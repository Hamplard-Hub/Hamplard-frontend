'use client';

import React, {
  useRef, useState, useEffect, useCallback,
  forwardRef, useImperativeHandle
} from 'react';
import { Loader2, Headphones, CloudOff } from 'lucide-react';
import { VideoControls } from './VideoControls';
import { useLowBandwidth } from '@/lib/hooks/use-low-bandwidth';
import {
  enqueueProgress,
  flushProgressQueueOnReconnect,
  hasQueuedProgress,
} from '@/lib/offline/progress-queue';
import type { VideoQualityLevel, VideoQualities } from '@/types';

// ── Types ──────────────────────────────────────────────────────────
interface VideoPlayerProps {
  /** URL of the video to play */
  src: string;
  /** Per-resolution source URLs for the quality selector */
  videoQualities?: VideoQualities;
  /** URL of the WebVTT subtitle track (optional) */
  captionsUrl?: string;
  /** enrollment id — used when saving progress to the API */
  enrollmentId?: string;
  /** lesson id — used when saving progress to the API */
  lessonId?: string;
  /** Called with the current watched seconds whenever progress is saved */
  onProgress?: (watchedSecs: number) => void;
  /** Called once when the video reaches ≥95% of its duration */
  onComplete?: () => void;
  /** Called when the video element fires its 'ended' event */
  onEnded?: () => void;
  /** Whether autoplay-next is currently enabled */
  autoplay?: boolean;
  /** Called when the user toggles the autoplay switch in the controls */
  onAutoplayChange?: (enabled: boolean) => void;
  /** Class name applied to the outermost wrapper */
  className?: string;
}

// ── Constants ─────────────────────────────────────────────────────
const AUTOSAVE_INTERVAL_MS  = 30_000; // save every 30 s
const COMPLETION_THRESHOLD  = 0.95;   // 95 %
const CAPTIONS_STORAGE_KEY = 'hamplard-captions-enabled';

// ── Component ─────────────────────────────────────────────────────
export const VideoPlayer = forwardRef<
  HTMLVideoElement,
  VideoPlayerProps
>(function VideoPlayerComponent({
  src,
  videoQualities,
  captionsUrl,
  enrollmentId,
  lessonId,
  onProgress,
  onComplete,
  onEnded,
  autoplay = false,
  onAutoplayChange,
  className = '',
}, ref) {
  // ── Refs ──────────────────────────────────────────────────────
  const videoRef      = useRef<HTMLVideoElement | null>(null);
  useImperativeHandle(ref, () => videoRef.current!, [])
  const wrapperRef    = useRef<HTMLDivElement | null>(null);
  const saveTimerRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const completedRef  = useRef(false);        // fire onComplete only once
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const captionsTrackRef = useRef<HTMLTrackElement | null>(null);

  // ── State ─────────────────────────────────────────────────────
  const [playing,      setPlaying]      = useState(false);
  const [currentTime,  setCurrentTime]  = useState(0);
  const [duration,     setDuration]     = useState(0);
  const [volume,       setVolume]       = useState(1);
  const [muted,        setMuted]        = useState(false);
  const [speed,        setSpeed]        = useState(1);
  const [hasCaptionsPreference, setHasCaptionsPreference] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(CAPTIONS_STORAGE_KEY) !== null;
  });
  const [subtitlesOn, setSubtitlesOn] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(CAPTIONS_STORAGE_KEY) === 'true';
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [buffering,    setBuffering]    = useState(false);
  const [showControls, setShowControls] = useState(true);
  // Tracks whether progress writes are waiting to sync (shows the badge).
  const [pendingSync,  setPendingSync]  = useState(false);

  // ── Low-bandwidth mode ────────────────────────────────────────
  const { enabled: lowBandwidth } = useLowBandwidth();
  const [audioOnly, setAudioOnly] = useState(false);

  // ── Quality state ─────────────────────────────────────────────
  const [quality, setQuality] = useState<VideoQualityLevel>(() =>
    lowBandwidth ? '360p' : 'auto',
  );
  // Tracks the URL currently loaded into the <video> element
  const [activeSrc, setActiveSrc] = useState(src);
  // Stash position before switching so we can restore it after load
  const pendingSeekRef = useRef<number | null>(null);

  // ── Reset quality when the lesson changes ────────────────────
  useEffect(() => {
    setQuality(lowBandwidth ? '360p' : 'auto');
    setActiveSrc(src);
    pendingSeekRef.current = null;
    pendingPlayRef.current = false;
  }, [src, lowBandwidth]);

  // ── Save progress helper ──────────────────────────────────────
  const saveProgress = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || !enrollmentId || !lessonId) return;
    const watched = Math.floor(vid.currentTime);
    try {
      // Dynamic import keeps the heavy API client out of the initial bundle
      const { lessonsApi } = await import('@/lib/api/services');
      await lessonsApi.updateProgress(lessonId, enrollmentId, watched);
      onProgress?.(watched);
    } catch (error) {
      // Offline (Issue #411): queue the update so it syncs once the
      // connection is back. Server errors are ignored — the next autosave
      // tick retries them anyway.
      const isNetworkError = !error || !(error as { response?: unknown }).response;
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      if (isNetworkError || offline) {
        try {
          const { queueProgressUpdate } = await import('@/lib/offline');
          queueProgressUpdate({ lessonId, enrollmentId, watchedSecs: watched });
        } catch {
          // Keep playback usable if local offline queuing is unavailable.
        }
      }
      // silently swallow — progress save should never crash the player
    }
  }, [enrollmentId, lessonId, onProgress]);

  // ── Save completion helper ────────────────────────────────────
  const saveCompletion = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || !enrollmentId || !lessonId) return;
    const watched = Math.floor(vid.currentTime);
    try {
      const { lessonsApi } = await import('@/lib/api/services');
      await lessonsApi.markComplete(lessonId, enrollmentId, watched);
    } catch (error) {
      // Offline: keep the completion so it is reconciled when back online.
      const isNetworkError = !error || !(error as { response?: unknown }).response;
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      if (isNetworkError || offline) {
        enqueueProgress({ lessonId, enrollmentId, watchedSecs: watched, completed: true });
        setPendingSync(true);
      }
    }
  }, [enrollmentId, lessonId]);

  // ── Auto-save every 30 s ──────────────────────────────────────
  useEffect(() => {
    saveTimerRef.current = setInterval(saveProgress, AUTOSAVE_INTERVAL_MS);
    return () => {
      if (saveTimerRef.current) clearInterval(saveTimerRef.current);
    };
  }, [saveProgress]);

  // ── Replay queued writes once connectivity returns ────────────
  useEffect(() => {
    setPendingSync(hasQueuedProgress());
    return flushProgressQueueOnReconnect(() => {
      setPendingSync(hasQueuedProgress());
    });
  }, []);

  // ── Sync subtitle track visibility ───────────────────────────
  useEffect(() => {
    if (hasCaptionsPreference) {
      window.sessionStorage.setItem(CAPTIONS_STORAGE_KEY, String(subtitlesOn));
    }
  }, [hasCaptionsPreference, subtitlesOn]);

  const syncCaptionTrack = useCallback(() => {
    const track = captionsTrackRef.current?.track;
    if (!track) return;
    if (hasCaptionsPreference) {
      track.mode = subtitlesOn && captionsUrl ? 'showing' : 'hidden';
    } else {
      setSubtitlesOn(track.mode === 'showing');
    }
  }, [captionsUrl, hasCaptionsPreference, subtitlesOn]);

  useEffect(() => {
    syncCaptionTrack();
  }, [syncCaptionTrack, activeSrc]);

  // ── Fullscreen change listener ────────────────────────────────
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // ── Keyboard shortcuts ────────────────────────────────────────
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;

      const focused = document.activeElement;
      if (focused?.closest('input, textarea, select, [contenteditable], dialog[open], [role="dialog"]')) return;
      if (e.key === ' ' && focused?.closest('button, [role="button"]')) return;

      const vid = videoRef.current;
      if (!vid) return;

      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlayPause();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          toggleFullscreen().catch(() => {
            // Fullscreen may be denied by browser policy.
          });
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          handleMute();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          handleSeek(Math.max(0, vid.currentTime - 10));
          break;
        case 'ArrowRight':
          e.preventDefault();
          handleSeek(Math.min(vid.duration || Infinity, vid.currentTime + 10));
          break;
        case 'ArrowUp':
          e.preventDefault();
          handleVolume(Math.min(1, vid.volume + 0.1));
          break;
        case 'ArrowDown':
          e.preventDefault();
          handleVolume(Math.max(0, vid.volume - 0.1));
          break;
        case '0':
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
        case '6':
        case '7':
        case '8':
        case '9':
          if (vid.duration) {
            e.preventDefault();
            const pct = parseInt(e.key, 10) / 10;
            handleSeek(vid.duration * pct);
          }
          break;
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Auto-hide controls after 3 s of inactivity ───────────────
  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setShowControls(false);
      }
    }, 3000);
  }, []);

  useEffect(() => () => {
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
  }, []);

  // ── Video event handlers ──────────────────────────────────────
  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    setCurrentTime(vid.currentTime);

    // Completion detection
    if (
      !completedRef.current &&
      vid.duration > 0 &&
      vid.currentTime / vid.duration >= COMPLETION_THRESHOLD
    ) {
      completedRef.current = true;
      void saveCompletion();
      onComplete?.();
    }
  };

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (vid) setDuration(vid.duration);
  };

  // Restore playback position + resume after a quality src switch
  const handleCanPlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (pendingSeekRef.current !== null) {
      vid.currentTime = pendingSeekRef.current;
      pendingSeekRef.current = null;
    }
    if (pendingPlayRef.current) {
      pendingPlayRef.current = false;
      vid.play().catch(() => {
        // Autoplay can be blocked by browser policy; playback remains paused.
      });
    }
  }, []);

  const handlePlay  = () => setPlaying(true);
  const handlePause = () => {
    setPlaying(false);
    saveProgress().catch(() => {
      // Prevent unexpected callback errors from disrupting playback.
    }); // save on every pause
  };
  const handleWaiting = () => setBuffering(true);
  const handlePlaying = () => setBuffering(false);
  const handleEnded   = () => {
    setPlaying(false);
    saveProgress().catch(() => {
      // Prevent unexpected callback errors from disrupting playback.
    });
    onEnded?.();
  };

  // ── Control callbacks (passed to VideoControls) ───────────────
  const togglePlayPause = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {
        // Playback may be blocked by browser policy; the player stays paused.
      });
    } else { vid.pause(); }
  };

  const handleSeek = (secs: number) => {
    const vid = videoRef.current;
    if (vid) vid.currentTime = secs;
  };

  const handleVolume = (vol: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.volume = vol;
    setVolume(vol);
    if (vol > 0) setMuted(false);
  };

  const handleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setMuted(vid.muted);
  };

  const handleSpeed = (rate: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = rate;
    setSpeed(rate);
  };

  const handleSubtitles = () => {
    setHasCaptionsPreference(true);
    setSubtitlesOn((s) => !s);
  };

  // ── Quality switching ─────────────────────────────────────────
  // Ref to remember whether we should resume playback after a src switch
  const pendingPlayRef = useRef(false);

  const handleQualityChange = useCallback((q: VideoQualityLevel) => {
    const vid = videoRef.current;
    if (!vid) return;

    // Resolve the URL for this quality level
    const url =
      q === 'auto'
        ? src
        : videoQualities?.[q as keyof VideoQualities] ?? src;

    // Nothing to do if the src isn't actually changing
    if (url === activeSrc && q === quality) return;

    // Stash current position so we can restore it after the new src loads
    pendingSeekRef.current = vid.currentTime;
    const wasPlaying = !vid.paused;

    setQuality(q);
    setActiveSrc(url);

    // The <video> src update + seek happens inside handleCanPlay below.
    // Store wasPlaying in a ref so handleCanPlay can resume if needed.
    pendingPlayRef.current = wasPlaying;
  }, [src, videoQualities, activeSrc, quality]);

  const toggleFullscreen = async () => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    if (!document.fullscreenElement) {
      await wrapper.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  // ── Render ────────────────────────────────────────────────────
  return (
    <div
      ref={wrapperRef}
      className={`relative group bg-black rounded-2xl overflow-hidden select-none ${className}`}
      onMouseMove={resetControlsTimer}
      onMouseEnter={resetControlsTimer}
      role="region"
      aria-label="Video player"
      // Let the wrapper receive keyboard events
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === ' ') e.preventDefault(); // prevent page scroll
      }}
    >
      {/* Audio-only overlay */}
      {audioOnly && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink-900 z-10 pointer-events-none">
          <Headphones className="h-16 w-16 text-white/70" />
          <p className="mt-3 text-sm text-white/60">Audio-only mode</p>
        </div>
      )}

      {/* Low-bandwidth audio-only toggle */}
      {lowBandwidth && (
        <button
          type="button"
          onClick={() => setAudioOnly((v) => !v)}
          className="absolute top-3 right-3 z-20 flex min-h-11 items-center gap-1.5 rounded-full bg-black/60 px-3 text-xs font-medium text-white transition-colors hover:bg-black/80"
        >
          <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
          {audioOnly ? 'Show video' : 'Audio only'}
        </button>
      )}

      {/* Offline-sync indicator */}
      {pendingSync && (
        <div
          role="status"
          aria-live="polite"
          className="absolute top-3 left-3 z-20 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white/90"
        >
          <CloudOff className="h-3 w-3" aria-hidden="true" />
          Saved offline
        </div>
      )}

      {/* The actual <video> element */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- captions handled via <track> */}
      <video
        ref={videoRef}
        src={activeSrc}
        style={audioOnly ? { visibility: 'hidden' } : undefined}
        className="lesson-caption-video w-full h-full"
        preload="metadata"
        playsInline
        onClick={togglePlayPause}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onCanPlay={handleCanPlay}
        onPlay={handlePlay}
        onPause={handlePause}
        onWaiting={handleWaiting}
        onPlaying={handlePlaying}
        onEnded={handleEnded}
        {...({ controlsList: 'nodownload' } as React.VideoHTMLAttributes<HTMLVideoElement>)}
      >
        {captionsUrl && (
          <track
            ref={captionsTrackRef}
            kind="subtitles"
            src={captionsUrl}
            srcLang="en"
            label="English captions"
            default={!hasCaptionsPreference}
            onLoad={syncCaptionTrack}
          />
        )}
      </video>
      <style>{`
        .lesson-caption-video::cue {
          background: rgba(0, 0, 0, 0.82);
          color: #fff;
          font-family: Arial, sans-serif;
          font-size: 1.05em;
          font-weight: 600;
          line-height: 1.35;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
        }
      `}</style>

      {/* Buffering spinner */}
      {buffering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Loader2 className="w-10 h-10 text-white/70 animate-spin" />
        </div>
      )}

      {/* Custom controls overlay */}
      <div
        data-controls
        className={`transition-opacity duration-300 ${
          showControls || !playing ? 'opacity-100' : 'opacity-0 pointer-events-none focus-within:opacity-100 focus-within:pointer-events-auto'
        }`}
      >
        <VideoControls
          playing={playing}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          muted={muted}
          speed={speed}
          subtitlesOn={subtitlesOn}
          isFullscreen={isFullscreen}
          hasCaptions={!!captionsUrl}
          autoplay={autoplay}
          onAutoplayChange={onAutoplayChange ?? (() => {})}
          quality={quality}
          videoQualities={videoQualities}
          onQualityChange={handleQualityChange}
          onPlayPause={togglePlayPause}
          onSeek={handleSeek}
          onVolume={handleVolume}
          onMute={handleMute}
          onSpeed={handleSpeed}
          onSubtitles={handleSubtitles}
          onFullscreen={toggleFullscreen}
        />
      </div>
    </div>
  );
});

