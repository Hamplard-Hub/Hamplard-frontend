'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Play, Pause, Volume2, VolumeX, Maximize, Minimize, Subtitles, Settings, Keyboard,
} from 'lucide-react';
import { cn, formatDuration } from '@/lib/utils';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';
import type { VideoQualityLevel, VideoQualities } from '@/types';

// ── Quality option definitions ─────────────────────────────────────────────
export const QUALITY_LEVELS: VideoQualityLevel[] = ['auto', '1080p', '720p', '480p', '360p'];

function qualityLabel(q: VideoQualityLevel): string {
  return q === 'auto' ? 'Auto' : q;
}

// ── Props ──────────────────────────────────────────────────────────────────
interface VideoControlsProps {
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  speed: number;
  subtitlesOn: boolean;
  isFullscreen: boolean;
  hasCaptions: boolean;
  /** Whether autoplay is currently enabled */
  autoplay: boolean;
  /** Called when the user toggles the autoplay switch */
  onAutoplayChange: (enabled: boolean) => void;
  /** Currently active quality level */
  quality: VideoQualityLevel;
  /** Map of available quality URLs — keys that are present become selectable */
  videoQualities?: VideoQualities;
  /** Called when the user picks a quality */
  onQualityChange: (q: VideoQualityLevel) => void;
  onPlayPause: () => void;
  onSeek: (secs: number) => void;
  onVolume: (vol: number) => void;
  onMute: () => void;
  onSpeed: (rate: number) => void;
  onSubtitles: () => void;
  onFullscreen: () => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

// ── Component ──────────────────────────────────────────────────────────────
export function VideoControls({
  playing, currentTime, duration, volume, muted, speed,
  subtitlesOn, isFullscreen, hasCaptions,
  autoplay, onAutoplayChange,
  quality, videoQualities, onQualityChange,
  onPlayPause, onSeek, onVolume, onMute, onSpeed, onSubtitles, onFullscreen,
}: VideoControlsProps) {
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const keyboardBtnRef = useRef<HTMLButtonElement>(null);
  const [qualityOpen, setQualityOpen] = useState(false);
  const qualityRef = useRef<HTMLDivElement>(null);
  const availableQualities = QUALITY_LEVELS.filter(
    (level) => level === 'auto' || Boolean(videoQualities?.[level]),
  );
  const showQualityButton = availableQualities.length > 1;

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!qualityRef.current?.contains(event.target as Node)) setQualityOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  return (
    <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pt-6 pb-2 flex flex-col gap-1.5">
      {/* Seek bar */}
      <input
        type="range"
        min={0}
        max={duration || 0}
        step={0.5}
        value={currentTime}
        onChange={(e) => onSeek(parseFloat(e.target.value))}
        className="w-full min-h-11 accent-saffron-500 cursor-pointer"
        aria-label="Seek"
      />

      {/* Controls row */}
      <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
        {/* Play / Pause */}
        <button
          onClick={onPlayPause}
          className="inline-flex h-11 w-11 items-center justify-center text-white transition-colors hover:text-saffron-300"
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing
            ? <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
            : <Play  className="w-4 h-4 fill-current" aria-hidden="true" />
          }
        </button>

        {/* Volume */}
        <button
          onClick={onMute}
          className="inline-flex h-11 w-11 items-center justify-center text-white transition-colors hover:text-saffron-300"
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted || volume === 0
            ? <VolumeX className="w-4 h-4" aria-hidden="true" />
            : <Volume2 className="w-4 h-4" aria-hidden="true" />
          }
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={muted ? 0 : volume}
          onChange={(e) => onVolume(parseFloat(e.target.value))}
          className="hidden md:block w-16 min-h-11 accent-saffron-500 cursor-pointer"
          aria-label="Volume"
        />

        {/* Time */}
        <span className="block text-white text-[10px] tabular-nums ml-1 select-none">
          {formatDuration(Math.floor(currentTime))} / {formatDuration(Math.floor(duration))}
        </span>

        <div className="flex-1" />

        {/* Speed */}
        <select
          value={speed}
          onChange={(e) => onSpeed(parseFloat(e.target.value))}
          className="block min-h-11 bg-transparent text-white text-xs cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-white/70 border border-white/20 rounded px-2 hover:border-white/50 transition-colors"
          aria-label="Playback speed"
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s} className="bg-ink-900 text-white">
              {s === 1 ? '1×' : `${s}×`}
            </option>
          ))}
        </select>

        {/* Quality selector — only rendered when multiple options exist */}
        {showQualityButton && (
          <div ref={qualityRef} className="relative">
            <button
              onClick={() => setQualityOpen((o) => !o)}
              className={cn(
                'flex min-h-11 items-center gap-1 text-[10px] font-medium px-2 rounded border transition-colors',
                qualityOpen
                  ? 'border-saffron-400 text-saffron-300 bg-saffron-500/20'
                  : 'border-white/20 text-white/80 hover:text-white hover:border-white/40',
              )}
              aria-label="Video quality"
              aria-expanded={qualityOpen}
              aria-haspopup="listbox"
              title="Video quality"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              {/* Show label only when a non-auto quality is active */}
              <span>{quality === 'auto' ? 'Quality' : quality}</span>
            </button>

            {/* Dropdown panel — opens upward */}
            {qualityOpen && (
              <ul
                role="listbox"
                aria-label="Select video quality"
                className="absolute bottom-full right-0 mb-1.5 w-28 rounded-xl overflow-hidden bg-ink-950/95 backdrop-blur-sm border border-white/10 shadow-xl py-1 z-30"
              >
                {availableQualities.map((q) => {
                  const isSelected = q === quality;
                  return (
                    <li key={q} role="option" aria-selected={isSelected}>
                      <button
                        onClick={() => {
                          onQualityChange(q);
                          setQualityOpen(false);
                        }}
                        className={cn(
                          'w-full min-h-11 flex items-center justify-between px-3 text-xs transition-colors',
                          isSelected
                            ? 'text-saffron-300 font-semibold bg-saffron-500/10'
                            : 'text-white/80 hover:text-white hover:bg-white/10',
                        )}
                      >
                        {qualityLabel(q)}
                        {isSelected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-saffron-400 flex-shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Captions are only offered when this lesson has a WebVTT track. */}
        {hasCaptions && (
          <button
            type="button"
            onClick={onSubtitles}
            title={subtitlesOn ? 'Hide captions' : 'Show captions'}
            className={cn(
              'inline-flex h-11 w-11 items-center justify-center rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300',
              subtitlesOn
                ? 'bg-saffron-500/25 text-saffron-200'
                : 'text-white hover:text-saffron-300',
            )}
            aria-label={subtitlesOn ? 'Turn captions off' : 'Turn captions on'}
            aria-pressed={subtitlesOn}
          >
            <Subtitles className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">CC</span>
          </button>
        )}

        {/* Autoplay toggle */}
        <button
          onClick={() => onAutoplayChange(!autoplay)}
          className={cn(
            'flex min-h-11 items-center gap-1 text-[10px] font-medium px-2 rounded-full border transition-colors',
            autoplay
              ? 'border-saffron-400 text-saffron-300 bg-saffron-500/20 hover:bg-saffron-500/30'
              : 'border-white/20 text-white/60 hover:text-white hover:border-white/40',
          )}
          aria-pressed={autoplay}
          aria-label={autoplay ? 'Autoplay on — click to turn off' : 'Autoplay off — click to turn on'}
          title="Autoplay next lecture"
        >
          {/* Mini toggle pill */}
          <span
            className={cn(
              'relative inline-flex h-3 w-5 rounded-full transition-colors duration-200',
              autoplay ? 'bg-saffron-500' : 'bg-white/20',
            )}
            aria-hidden="true"
          >
            <span
              className={cn(
                'absolute top-0.5 h-2 w-2 rounded-full bg-white shadow transition-transform duration-200',
                autoplay ? 'translate-x-2.5' : 'translate-x-0.5',
              )}
            />
          </span>
          Autoplay
        </button>

        <button
          ref={keyboardBtnRef}
          type="button"
          onClick={() => setShortcutsOpen(true)}
          className="inline-flex h-11 w-11 items-center justify-center text-white transition-colors hover:text-saffron-300"
          aria-label="Keyboard shortcuts"
          aria-haspopup="dialog"
          title="Keyboard shortcuts"
        >
          <Keyboard className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Fullscreen */}
        <button
          onClick={onFullscreen}
          className="inline-flex h-11 w-11 items-center justify-center text-white transition-colors hover:text-saffron-300"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          {isFullscreen
            ? <Minimize className="w-4 h-4" aria-hidden="true" />
            : <Maximize className="w-4 h-4" aria-hidden="true" />
          }
        </button>
      </div>

      <KeyboardShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        triggerRef={keyboardBtnRef}
      />
    </div>
  );
}

