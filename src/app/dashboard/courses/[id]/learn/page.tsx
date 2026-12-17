"use client";

import { useEffect, useState, useRef, useCallback, useMemo, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useParams, useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  CheckCircle2, Circle, ChevronDown, ChevronRight,
  Download, Loader2, ArrowLeft, Award, SkipForward, MessageSquare, Lock,
  Clock, Maximize2, Minimize2, Printer, Check, HardDriveDownload,
} from 'lucide-react';
import Link from 'next/link';
import { coursesApi, enrollmentsApi, lessonsApi } from '@/lib/api/services';
import { formatDuration, cn } from '@/lib/utils';
import { useToast } from '@/lib/hooks/use-toast';
import { sanitizeHtml } from '@/lib/utils/sanitize';
import CourseCompletionModal from '@/components/learn/CourseCompletionModal';
import { AssignmentSubmission } from '@/components/learn/AssignmentSubmission';
import { VideoPlayer } from '@/components/learn/VideoPlayer';
import { AutoplayCountdown } from '@/components/learn/AutoplayCountdown';
import NotesPanel from '@/components/learn/NotesPanel';
import { QuizComponent } from '@/components/learn/QuizComponent';
import { StepChecklist } from '@/components/learn/StepChecklist';
import PrintableLessonGuide from '@/components/learn/PrintableLessonGuide';
import { getModuleLockInfo } from '@/components/learn/LearnSidebar';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { useOfflineDownloads } from '@/lib/hooks/use-offline-downloads';
import { queueProgressUpdate } from '@/lib/offline';
import type { Course, Enrollment, Lesson, QuizQuestion } from '@/types';

// ── Constants ──────────────────────────────────────────────────────────────
const AUTOPLAY_STORAGE_KEY = 'hamplard:autoplay';
const FOCUS_MODE_STORAGE_KEY = 'hamplard_learn_focus_mode';
const WORDS_PER_MINUTE = 200;

// SidebarTab type
type SidebarTab = 'lessons' | 'notes' | 'qa';

const SIDEBAR_TABS: SidebarTab[] = ['lessons', 'notes', 'qa'];
const SIDEBAR_TAB_LABELS: Record<SidebarTab, string> = {
  lessons: 'Lessons',
  notes: 'Notes',
  qa: 'Q&A',
};

// Fallback questions shown when a QUIZ lesson has no quiz data
const DEFAULT_QUIZ_QUESTIONS: QuizQuestion[] = [];

// ── Helpers ────────────────────────────────────────────────────────────────

/** Returns the flat ordered list of all lessons across every module */
function flatLessons(course: Course): Lesson[] {
  return course.modules?.flatMap((m) => m.lessons) ?? [];
}

// ── Component ──────────────────────────────────────────────────────────────

export default function LearnPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const lessonParam = searchParams.get('lesson');
  // Captured once so the initial load does not re-run on every lesson change
  const initialLessonRef = useRef<string | null>(lessonParam);
  const toast = useToast();

  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<'notFound' | 'network' | null>(null);
  const [marking, setMarking] = useState(false);
  const [markError, setMarkError] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("lessons");
  const sidebarTabRefs = useRef<Partial<Record<SidebarTab, HTMLButtonElement | null>>>({});

  // WAI-ARIA tabs pattern: arrow keys move between tabs (with wrap-around),
  // Home/End jump to the first/last tab. Selection follows focus.
  const handleSidebarTabKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>, current: SidebarTab) => {
      const index = SIDEBAR_TABS.indexOf(current);
      let nextIndex: number | null = null;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        nextIndex = (index + 1) % SIDEBAR_TABS.length;
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        nextIndex = (index - 1 + SIDEBAR_TABS.length) % SIDEBAR_TABS.length;
      } else if (e.key === 'Home') {
        nextIndex = 0;
      } else if (e.key === 'End') {
        nextIndex = SIDEBAR_TABS.length - 1;
      }

      if (nextIndex === null) return;
      e.preventDefault();
      const next = SIDEBAR_TABS[nextIndex];
      setSidebarTab(next);
      sidebarTabRefs.current[next]?.focus();
    },
    [],
  );
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // ── Autoplay state ───────────────────────────────────────────────────────
  const [autoplay, setAutoplay] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const stored = window.localStorage.getItem(AUTOPLAY_STORAGE_KEY);
    return stored === null ? true : stored === 'true';
  });
  const [showCountdown, setShowCountdown] = useState(false);

  const progressRef = useRef<NodeJS.Timeout | null>(null);
  const previousCompletedCountRef = useRef<number | null>(null);
  const hasInitializedCompletionState = useRef(false);

  // videoRef forwarded into VideoPlayer so NotesPanel can read current time
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const completedIds = useMemo(() => {
    return new Set(
      enrollment?.lessonProgress
        ?.filter((p: { completed: boolean }) => p.completed)
        .map((p: { lessonId: string }) => p.lessonId) ?? [],
    );
  }, [enrollment]);

  const handleSeek = useCallback((timestamp: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = timestamp;
      videoRef.current.play?.().catch(() => {});
    }
  }, []);

  // ── Derived: next lesson ─────────────────────────────────────────────────
  const nextLesson = useMemo<Lesson | null>(() => {
    if (!course || !activeLesson) return null;
    const all = flatLessons(course);
    const idx = all.findIndex((l) => l.id === activeLesson.id);
    return idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;
  }, [course, activeLesson]);

  // selectLesson: named alias for setActiveLesson used in QuizComponent onContinue
  const selectLesson = useCallback((lesson: Lesson) => {
    setActiveLesson(lesson);
    const params = new URLSearchParams(searchParams.toString());
    params.set('lesson', lesson.id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [router, pathname, searchParams]);

  // ── Persist autoplay preference ──────────────────────────────────────────
  const handleAutoplayChange = useCallback((enabled: boolean) => {
    setAutoplay(enabled);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(enabled));
    }
    if (!enabled) setShowCountdown(false);
  }, []);

  // ── Video ended handler ──────────────────────────────────────────────────
  const handleVideoEnded = useCallback(() => {
    if (autoplay && nextLesson) {
      setShowCountdown(true);
    }
  }, [autoplay, nextLesson]);

  // ── Navigate to next lecture ─────────────────────────────────────────────
  const goToNext = useCallback(() => {
    if (!nextLesson || !course) return;
    const nextModIdx = course.modules?.findIndex((m) =>
      m.lessons.some((l) => l.id === nextLesson.id),
    ) ?? -1;
    if (nextModIdx !== -1 && course.modules) {
      const lock = getModuleLockInfo(course.modules[nextModIdx], nextModIdx, course.modules, completedIds);
      if (lock.isLocked) {
        toast.warning({
          title: 'Lesson Locked',
          description: lock.reason || 'This lesson is currently locked.',
        });
        setShowCountdown(false);
        return;
      }
    }
    setShowCountdown(false);
    selectLesson(nextLesson);
  }, [nextLesson, selectLesson]);

  const cancelCountdown = useCallback(() => {
    setShowCountdown(false);
  }, []);

  // ── Initial data load ────────────────────────────────────────────────────
  const loadCourseData = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    Promise.all([
      coursesApi.get(id),
      enrollmentsApi.get(id),
    ]).then(([c, e]) => {
      setCourse(c);
      setEnrollment(e);
      // Open first module by default
      if (c.modules?.[0]) setExpanded({ [c.modules[0].id]: true });
      // Start from first incomplete, non-locked lesson
      const allLessons = flatLessons(c);
      const completedSet = new Set(
        e.lessonProgress?.filter((p: { completed: boolean }) => p.completed).map((p: { lessonId: string }) => p.lessonId),
      );
      const requested = initialLessonRef.current
        ? allLessons.find((l) => l.id === initialLessonRef.current)
        : undefined;
      const first = requested ?? allLessons.find((l) => {
        if (completedSet.has(l.id)) return false;
        const modIdx = c.modules?.findIndex((m) => m.lessons.some((ml) => ml.id === l.id)) ?? -1;
        if (modIdx !== -1 && c.modules) {
          const lock = getModuleLockInfo(c.modules[modIdx], modIdx, c.modules, completedSet);
          if (lock.isLocked) return false;
        }
        return true;
      }) ?? allLessons[0];
      if (first) {
        setActiveLesson(first);
        const owner = c.modules?.find((m) => m.lessons.some((l) => l.id === first.id));
        const open = owner ?? c.modules?.[0];
        if (open) setExpanded({ [open.id]: true });
      }
    })
    .catch((err) => {
      console.error(err);
      const status = (err as { response?: { status?: number }; status?: number })?.response?.status ?? (err as { status?: number })?.status;
      if (status === 404) {
        setLoadError('notFound');
      } else {
        setLoadError('network');
      }
    })
    .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadCourseData();
    return () => { if (progressRef.current) clearInterval(progressRef.current); };
  }, [loadCourseData]);

  // ── Course completion detection ──────────────────────────────────────────
  useEffect(() => {
    if (!course || !enrollment) return;

    const totalLessons = flatLessons(course).length;
    const completedCount = enrollment.lessonProgress?.filter((p: { completed: boolean }) => p.completed).length ?? 0;
    const isComplete = totalLessons > 0 && completedCount >= totalLessons;
    const previouslyIncomplete =
      previousCompletedCountRef.current === null ||
      previousCompletedCountRef.current < totalLessons;
    const newlyCompleted =
      hasInitializedCompletionState.current && previouslyIncomplete && isComplete;

    previousCompletedCountRef.current = completedCount;
    hasInitializedCompletionState.current = true;

    if (!isComplete) {
      setShowCompletionModal(false);
      return;
    }

    const storageKey = `course-completion:${course.id}`;
    const hasSeenModal =
      typeof window !== 'undefined' &&
      window.localStorage.getItem(storageKey) === 'true';

    if (newlyCompleted && !hasSeenModal) {
      setShowCompletionModal(true);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(storageKey, "true");
      }
    } else {
      setShowCompletionModal(false);
    }
  }, [course, enrollment]);

  // ── Dismiss countdown when lesson changes (e.g. sidebar click) ──────────
  useEffect(() => {
    setShowCountdown(false);
    setMarkError(null);
  }, [activeLesson]);

  // Follow ?lesson= changes (back/forward, manual URL edits)
  useEffect(() => {
    if (!course || !lessonParam || activeLesson?.id === lessonParam) return;
    const match = flatLessons(course).find((l) => l.id === lessonParam);
    if (!match) return;
    setActiveLesson(match);
    const owner = course.modules?.find((m) => m.lessons.some((l) => l.id === match.id));
    if (owner) setExpanded((p) => ({ ...p, [owner.id]: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonParam, course]);

  // ── Helpers ──────────────────────────────────────────────────────────────
  const isLessonCompleted = (lessonId: string) =>
    enrollment?.lessonProgress?.some(
      (p: { lessonId: string; completed: boolean }) => p.lessonId === lessonId && p.completed,
    ) ?? false;

  const handleMarkComplete = useCallback(async () => {
    if (!activeLesson || !enrollment || marking) return;
    setMarking(true);
    setMarkError(null);
    try {
      await lessonsApi.markComplete(activeLesson.id, enrollment.id);
      const updated = await enrollmentsApi.get(id);
      setEnrollment(updated);
    } catch (err) {
      console.error(err);
      // Offline (or the API is unreachable): queue the completion so it is
      // delivered as soon as the connection returns.
      queueProgressUpdate({
        lessonId: activeLesson.id,
        enrollmentId: enrollment.id,
        completed: true,
      });
      setMarkError(
        'Could not reach the server. Your progress was saved and will sync when you reconnect.',
      );
    } finally {
      setMarking(false);
    }
  }, [activeLesson, enrollment, marking, id]);

  // ── Print the lesson guide (Issue #410) ─────────────────────────────────
  const handlePrintGuide = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.print();
  }, []);

  // ── Offline download (Issue #411) ───────────────────────────────────────
  const {
    supported: offlineSupported,
    isDownloaded,
    downloadingId,
    download: downloadForOffline,
  } = useOfflineDownloads();

  const handleDownloadForOffline = useCallback(async () => {
    if (!activeLesson || !course) return;
    await downloadForOffline(activeLesson, { id: course.id, title: course.title });
  }, [activeLesson, course, downloadForOffline]);

  // ── Focus mode state & keyboard shortcuts (Issue #404) ────────────────────
  const [focusMode, setFocusMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(FOCUS_MODE_STORAGE_KEY) === 'true';
  });

  const toggleFocusMode = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(FOCUS_MODE_STORAGE_KEY, String(next));
      }
      return next;
    });
  }, []);

  const exitFocusMode = useCallback(() => {
    setFocusMode(false);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(FOCUS_MODE_STORAGE_KEY, 'false');
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFocusMode();
      } else if (e.key === 'Escape' && focusMode) {
        e.preventDefault();
        exitFocusMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleFocusMode, exitFocusMode, focusMode]);

  // ── Reading progress & estimated read time (Issue #405) ───────────────────
  const contentScrollRef = useRef<HTMLDivElement | null>(null);
  const [readingProgress, setReadingProgress] = useState(0);
  const hasAutoCompletedRef = useRef(false);

  const { wordCount, readTimeMinutes } = useMemo(() => {
    if (!activeLesson?.content) return { wordCount: 0, readTimeMinutes: 1 };
    const plainText = activeLesson.content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = plainText ? plainText.split(' ').filter(Boolean).length : 0;
    const mins = Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
    return { wordCount: words, readTimeMinutes: mins };
  }, [activeLesson?.content]);

  useEffect(() => {
    hasAutoCompletedRef.current = false;
    setReadingProgress(0);
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTop = 0;
    }
  }, [activeLesson?.id]);

  const handleScroll = useCallback(() => {
    const el = contentScrollRef.current;
    if (!el || activeLesson?.type !== 'TEXT') return;

    const scrollTop = el.scrollTop;
    const scrollHeight = el.scrollHeight - el.clientHeight;
    if (scrollHeight <= 0) {
      setReadingProgress(100);
      return;
    }

    const currentPercent = Math.min(100, Math.max(0, Math.round((scrollTop / scrollHeight) * 100)));
    setReadingProgress(currentPercent);

    if (currentPercent >= 95 && !hasAutoCompletedRef.current) {
      hasAutoCompletedRef.current = true;
      if (activeLesson && !isLessonCompleted(activeLesson.id)) {
        handleMarkComplete();
        toast.success({
          title: 'Lesson Completed',
          description: 'You finished reading this lesson!',
        });
      }
    }
  }, [activeLesson, isLessonCompleted, handleMarkComplete, toast]);

  const totalLessons   = course ? flatLessons(course).length : 0;
  const completedCount = enrollment?.lessonProgress?.filter((p: { completed: boolean }) => p.completed).length ?? 0;
  const progress       = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  // ── Render ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="flex justify-center py-16">
      <Loader2 className="w-6 h-6 text-saffron-500 animate-spin" />
    </div>
  );

  if (loadError === 'network') {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
        <p className="text-ink-700 font-medium mb-3">Failed to load course. Please check your connection.</p>
        <button
          onClick={loadCourseData}
          className="btn-primary inline-flex items-center gap-2"
        >
          Try again
        </button>
      </div>
    );
  }

  if (loadError === 'notFound' || !course)
    return (
      <div className="text-center py-16 text-ink-500">Course not found.</div>
    );

  return (
    <div className="-m-3 flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-[var(--color-bg-page)] sm:-m-6 md:flex-row print-root">
      {course && (
        <CourseCompletionModal
          open={showCompletionModal}
          courseTitle={course.title}
          courseId={course.id}
          onClose={() => setShowCompletionModal(false)}
        />
      )}

      {/* Print-only lesson guide (Issue #410) — hidden on screen, revealed by
          the print stylesheet in src/styles/globals.css. */}
      {activeLesson && (
        <PrintableLessonGuide course={course} lesson={activeLesson} />
      )}

      {/* ── Lesson sidebar ──────────────────────────────────────────────── */}
      <aside className={cn(
        "w-72 bg-white dark:bg-ink-900 border-r border-ink-100 dark:border-ink-700 flex flex-col flex-shrink-0 overflow-y-auto transition-all duration-200",
        focusMode && "hidden md:hidden"
      )}>
      <button
        type="button"
        onClick={() => setSidebarOpen((o) => !o)}
        aria-expanded={sidebarOpen}
        aria-controls="learn-curriculum"
        className="md:hidden flex flex-shrink-0 items-center justify-between border-b border-ink-100 dark:border-ink-700 bg-white dark:bg-ink-900 px-4 py-3 text-sm font-medium text-ink-700 dark:text-ink-100"
      >
        <span>Course content</span>
        {sidebarOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      <div
        id="learn-curriculum"
        className={cn(
          sidebarOpen ? 'flex' : 'hidden',
          'md:flex w-full max-h-[40vh] md:max-h-none md:w-72 flex-col flex-shrink-0 overflow-y-auto',
          'bg-white dark:bg-ink-900 border-b border-ink-100 dark:border-ink-700 md:border-b-0 md:border-r',
        )}
      >
        {/* Header */}
        <div className="p-4 border-b border-ink-100">
          <Link
            href={`/dashboard/courses/${id}`}
            className="flex items-center gap-1.5 text-xs text-ink-400 hover:text-ink-700 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3 h-3" />
            Back to overview
          </Link>
          <h2 className="text-sm font-semibold text-ink-900 dark:text-ink-100 line-clamp-2">{course.title}</h2>
          <div className="mt-2.5">
            <div className="flex justify-between text-xs text-ink-400 mb-1">
              <span>{completedCount}/{totalLessons} lessons</span>
              <span>{progress}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>

        {/* Sidebar tab switcher */}
        <div
          role="tablist"
          aria-label="Course sidebar"
          aria-orientation="horizontal"
          className="flex border-b border-ink-100 text-xs font-medium"
        >
          {SIDEBAR_TABS.map((tab) => {
            const selected = sidebarTab === tab;
            return (
              <button
                key={tab}
                ref={(el) => {
                  sidebarTabRefs.current[tab] = el;
                }}
                type="button"
                role="tab"
                id={`sidebar-tab-${tab}`}
                aria-selected={selected}
                aria-controls={`sidebar-panel-${tab}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setSidebarTab(tab)}
                onKeyDown={(e) => handleSidebarTabKeyDown(e, tab)}
                className={cn(
                  'flex-1 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-saffron-500',
                  selected
                    ? 'text-saffron-700 border-b-2 border-saffron-500'
                    : 'text-ink-400 hover:text-ink-700',
                )}
              >
                {SIDEBAR_TAB_LABELS[tab]}
              </button>
            );
          })}
        </div>

        {/* Modules + lessons */}
        {sidebarTab === "lessons" && (
          <div
            role="tabpanel"
            id="sidebar-panel-lessons"
            aria-labelledby="sidebar-tab-lessons"
            className="flex-1"
          >
            {course.modules?.map((module, mIdx) => {
              const lockInfo = getModuleLockInfo(module, mIdx, course.modules ?? [], completedIds);
              const isLocked = lockInfo.isLocked;

              return (
              <div key={module.id} className="border-b border-ink-50">
                <button
                  onClick={() =>
                    setExpanded((p) => ({ ...p, [module.id]: !p[module.id] }))
                  }
                  className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-ink-50 dark:hover:bg-ink-700 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink-700 dark:text-ink-100 truncate">{module.title}</p>
                    <p className="text-[10px] text-ink-400 mt-0.5">
                      {module.lessons.length} lesson{module.lessons.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  {isLocked ? (
                    <div className="flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-[10px] font-medium border border-amber-200 flex-shrink-0">
                      <Lock className="w-3 h-3" />
                      <span>{lockInfo.reason}</span>
                    </div>
                  ) : expanded[module.id] ? (
                    <ChevronDown className="w-3.5 h-3.5 text-ink-400 flex-shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-ink-400 flex-shrink-0" />
                  )}
                </button>

                {expanded[module.id] && (
                  <div className="pb-1">
                    {module.lessons.map((lesson) => {
                      const done   = isLessonCompleted(lesson.id);
                      const active = activeLesson?.id === lesson.id;
                      return (
                        <button
                          key={lesson.id}
                          onClick={() => {
                            if (isLocked) {
                              toast.warning({
                                title: 'Lesson Locked',
                                description: lockInfo.reason || 'Complete previous module to unlock this lesson.',
                              });
                              return;
                            }
                            selectLesson(lesson);
                          }}
                          className={cn(
                            'w-full flex items-start gap-2.5 px-4 py-2.5 text-left transition-colors',
                            active ? 'bg-saffron-50 dark:bg-saffron-900/30' : 'hover:bg-ink-50 dark:hover:bg-ink-700',
                            isLocked && 'opacity-80 cursor-not-allowed',
                          )}
                        >
                          {isLocked ? (
                            <Lock className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                          ) : done ? (
                            <CheckCircle2 className="w-4 h-4 text-leaf-500 flex-shrink-0 mt-0.5" />
                          ) : (
                            <Circle
                              className={cn(
                                'w-4 h-4 flex-shrink-0 mt-0.5',
                                active ? 'text-saffron-500' : 'text-ink-300',
                              )}
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p
                              className={cn(
                                'text-xs leading-snug',
                                active
                                  ? 'font-semibold text-saffron-700'
                                  : isLocked
                                    ? 'text-ink-400'
                                    : done
                                      ? 'text-ink-500'
                                      : 'text-ink-700',
                              )}
                            >
                              {lesson.title}
                            </p>
                            {isLocked && lockInfo.reason ? (
                              <p className="text-[10px] text-amber-600 mt-0.5">
                                {lockInfo.reason}
                              </p>
                            ) : lesson.videoDuration ? (
                              <p className="text-[10px] text-ink-400 mt-0.5">
                                {formatDuration(lesson.videoDuration)}
                              </p>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
          </div>
        )}

        {sidebarTab === "notes" && (
          <div
            role="tabpanel"
            id="sidebar-panel-notes"
            aria-labelledby="sidebar-tab-notes"
            className="flex-1 overflow-hidden"
          >
            {activeLesson && (
              <NotesPanel
                courseId={id}
                lectureId={activeLesson.id}
                videoRef={videoRef}
                courseTitle={course.title}
                lectureTitle={activeLesson.title}
              />
            )}
          </div>
        )}

        {sidebarTab === "qa" && (
          <div
            role="tabpanel"
            id="sidebar-panel-qa"
            aria-labelledby="sidebar-tab-qa"
            tabIndex={0}
            className="flex-1 flex items-center justify-center text-ink-400 px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-saffron-500"
          >
            <div className="text-center">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-xs">Q&amp;A coming soon</p>
            </div>
          </div>
        )}
      </div>
      </aside>

      {/* ── Main lesson content ──────────────────────────────────────────── */}
      <div
        ref={contentScrollRef}
        onScroll={handleScroll}
        className={cn(
          "flex-1 overflow-y-auto p-6 transition-all duration-200",
          focusMode && "p-4 sm:p-8"
        )}
      >
        {activeLesson ? (
          <div className={cn("max-w-3xl mx-auto", focusMode && "max-w-4xl")}>
            {/* Focus Mode Banner (active) */}
            {focusMode && (
              <div className="sticky top-0 z-30 mb-4 flex items-center justify-between rounded-xl bg-ink-900/90 px-4 py-2.5 text-white shadow-lg backdrop-blur-sm animate-fade-in">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 rounded-full bg-saffron-400 animate-pulse" />
                  <span className="text-xs font-medium text-ink-100">Focus Mode</span>
                  <span className="hidden sm:inline text-[10px] text-ink-400 font-mono">(Press Esc to exit)</span>
                </div>
                <button
                  type="button"
                  onClick={exitFocusMode}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20 transition-colors"
                  aria-label="Exit Focus Mode"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  Exit Focus
                </button>
              </div>
            )}

            {/* Breadcrumb — sits above the lesson content */}
            {!focusMode && (
              <Breadcrumb
                items={[
                  { label: "Dashboard", href: "/dashboard" },
                  { label: "My Courses", href: "/dashboard/courses" },
                  { label: course.title, href: `/dashboard/courses/${id}` },
                  { label: activeLesson.title },
                ]}
                className="mb-5"
              />
            )}

            {/* Video */}
            {activeLesson.videoUrl && (
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-black mb-5 print-hide">
                <VideoPlayer
                  key={activeLesson.videoUrl}
                  ref={videoRef}
                  src={activeLesson.videoUrl}
                  videoQualities={activeLesson.videoQualities}
                  enrollmentId={enrollment?.id}
                  lessonId={activeLesson.id}
                  autoplay={autoplay}
                  onAutoplayChange={handleAutoplayChange}
                  onEnded={handleVideoEnded}
                  className="w-full h-full"
                />

                {/* Autoplay countdown overlay */}
                {showCountdown && nextLesson && (
                  <AutoplayCountdown
                    nextTitle={nextLesson.title}
                    seconds={5}
                    onComplete={goToNext}
                    onCancel={cancelCountdown}
                  />
                )}
              </div>
            )}

            {/* Step-by-step practical checklist */}
            {activeLesson.steps && activeLesson.steps.length > 0 && (
              <StepChecklist
                key={activeLesson.id}
                lessonId={activeLesson.id}
                steps={activeLesson.steps}
                onSeek={handleSeek}
                className="mb-5"
              />
            )}

            {/* Text content with Reading Progress Bar & Read Time Estimate (Issue #405) */}
            {activeLesson.type === "TEXT" && activeLesson.content && (
              <div className="relative mb-5">
                {/* Sticky Reading Progress Indicator */}
                <div className="sticky top-0 z-20 mb-3 rounded-xl border border-ink-100 bg-white/95 p-3 backdrop-blur-sm shadow-sm dark:border-ink-700 dark:bg-ink-900/95">
                  <div className="flex items-center justify-between text-xs text-ink-500 mb-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-saffron-800">
                      <Clock className="w-3.5 h-3.5 text-saffron-600" />
                      {readTimeMinutes} min read ({wordCount} words)
                    </span>
                    <span className="font-mono text-[11px] text-ink-500 font-medium">
                      {readingProgress}% read
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
                    <div
                      className="h-full rounded-full bg-saffron-500 transition-all duration-150"
                      style={{ width: `${readingProgress}%` }}
                      role="progressbar"
                      aria-valuenow={readingProgress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    />
                  </div>
                </div>

                <div className="card p-6 prose prose-sm max-w-none">
                  <div
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(activeLesson.content) }}
                  />
                </div>
              </div>
            )}

            {/* Quiz / assessment */}
            {activeLesson.type === "QUIZ" && (
              <div className="mb-5">
                <QuizComponent
                  questions={activeLesson.quiz ?? DEFAULT_QUIZ_QUESTIONS}
                  onContinue={
                    nextLesson ? () => selectLesson(nextLesson) : undefined
                  }
                />
              </div>
            )}

            {/* Title + controls row (Focus Mode + Mark complete) */}
            <div className="flex items-start justify-between mb-5 gap-4">
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-xl font-semibold text-ink-900 dark:text-ink-100 mb-1">
                  {activeLesson.title}
                </h1>
                {activeLesson.description && (
                  <p className="text-sm text-ink-500">
                    {activeLesson.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2.5 flex-shrink-0">
                {/* Download the lesson for offline viewing (Issue #411) */}
                {offlineSupported && (
                  <button
                    type="button"
                    onClick={handleDownloadForOffline}
                    disabled={downloadingId === activeLesson.id || isDownloaded(activeLesson.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-medium text-ink-700 hover:bg-ink-50 hover:text-ink-900 transition-colors shadow-sm dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100 dark:hover:bg-ink-700 dark:hover:text-white disabled:cursor-default disabled:opacity-70"
                    title={
                      isDownloaded(activeLesson.id)
                        ? 'This lesson is available offline'
                        : 'Download this lesson for offline viewing'
                    }
                    aria-label="Download lesson for offline viewing"
                  >
                    {downloadingId === activeLesson.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-ink-500" />
                    ) : isDownloaded(activeLesson.id) ? (
                      <Check className="w-4 h-4 text-leaf-600" />
                    ) : (
                      <HardDriveDownload className="w-4 h-4 text-ink-500" />
                    )}
                    <span className="hidden sm:inline">
                      {downloadingId === activeLesson.id
                        ? 'Downloading…'
                        : isDownloaded(activeLesson.id)
                          ? 'Saved offline'
                          : 'Download'}
                    </span>
                  </button>
                )}

                {/* Print the lesson guide (Issue #410) */}
                <button
                  type="button"
                  onClick={handlePrintGuide}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-medium text-ink-700 hover:bg-ink-50 hover:text-ink-900 transition-colors shadow-sm dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100 dark:hover:bg-ink-700 dark:hover:text-white"
                  title="Print this lesson guide"
                  aria-label="Print lesson guide"
                >
                  <Printer className="w-4 h-4 text-ink-500" />
                  <span className="hidden sm:inline">Print guide</span>
                </button>

                {/* Focus mode toggle button (Issue #404) */}
                <button
                  type="button"
                  onClick={toggleFocusMode}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-medium text-ink-700 hover:bg-ink-50 hover:text-ink-900 transition-colors shadow-sm dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100 dark:hover:bg-ink-700 dark:hover:text-white"
                  title={focusMode ? "Exit Focus Mode (Esc)" : "Enter Focus Mode (F)"}
                  aria-label="Toggle Focus Mode"
                >
                  {focusMode ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5 text-ink-500" />
                      <span className="hidden sm:inline">Exit Focus</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5 text-ink-500" />
                      <span className="hidden sm:inline">Focus Mode</span>
                      <kbd className="hidden sm:inline-block rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-mono text-ink-500">
                        F
                      </kbd>
                    </>
                  )}
                </button>

                <div className="flex flex-col items-end">
                  {!isLessonCompleted(activeLesson.id) ? (
                    <button
                      onClick={handleMarkComplete}
                      disabled={marking}
                      className="btn-leaf flex-shrink-0"
                    >
                      {marking ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      Mark complete
                    </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-leaf-600 bg-leaf-50 px-3 py-1.5 rounded-xl">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Completed
                  </span>
                )}
                {markError && (
                  <p role="alert" className="mt-2 text-xs text-rose-500 text-right">
                    {markError}
                  </p>
                )}
              </div>
            </div>
          </div>

            {activeLesson.type === 'ASSIGNMENT' && (
              <AssignmentSubmission key={activeLesson.id} lesson={activeLesson} />
            )}

            {/* Downloadable resource */}
            {activeLesson.resourceUrl && (
              <a
                href={activeLesson.resourceUrl}
                download
                className="btn-secondary inline-flex mb-5"
              >
                <Download className="w-4 h-4" />
                Download lesson resource
              </a>
            )}

            {/* Next lecture button (shown when autoplay is OFF and there's no video) */}
            {!autoplay && nextLesson && !activeLesson.videoUrl && (
              <div className="flex justify-end mb-5">
                <button
                  onClick={goToNext}
                  className="btn-secondary inline-flex items-center gap-2"
                >
                  <SkipForward className="w-4 h-4" />
                  Next lecture
                </button>
              </div>
            )}

            {/* Completion celebration */}
            {progress === 100 && !showCompletionModal && (
              <div className="card p-6 bg-gradient-to-br from-saffron-50 to-leaf-50 border-saffron-100 text-center">
                <div className="text-4xl mb-3">🎓</div>
                <h2 className="font-display text-xl font-semibold text-ink-900 mb-2">
                  Course complete!
                </h2>
                <p className="text-sm text-ink-500 mb-4">
                  You&apos;ve finished all lessons. Your certificate will be
                  issued shortly.
                </p>
                <Link
                  href="/dashboard/certificates"
                  className="btn-primary inline-flex"
                >
                  <Award className="w-4 h-4" />
                  View my certificates
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-ink-400">
            <p className="text-sm">Select a lesson to start learning</p>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";

export function usePersistentState<T>(
  key: string,
  defaultValue: T
): [T, (value: T | ((previous: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(defaultValue);
  const [isHydrated, setIsHydrated] = useState(false);

  // Read localStorage only after mounting.
  useEffect(() => {
    try {
      const storedValue = localStorage.getItem(key);

      if (storedValue !== null) {
        setValue(JSON.parse(storedValue) as T);
      }
    } catch (error) {
      console.error(
        `Unable to read persistent state for "${key}":`,
        error
      );
    } finally {
      setIsHydrated(true);
    }
  }, [key]);

  // Update React state and persist the new value.
  const updateValue = useCallback(
    (nextValue: T | ((previous: T) => T)) => {
      setValue((previous) => {
        const resolvedValue =
          typeof nextValue === "function"
            ? (nextValue as (previous: T) => T)(previous)
            : nextValue;

        try {
          localStorage.setItem(
            key,
            JSON.stringify(resolvedValue)
          );
        } catch (error) {
          console.error(
            `Unable to save persistent state for "${key}":`,
            error
          );
        }

        return resolvedValue;
      });
    },
    [key]
  );

  return [value, updateValue, isHydrated];
}

"use client";

import { useCallback, useEffect, useState } from "react";

export function usePersistentState<T>(
  key: string,
  defaultValue: T
): [T, (value: T | ((previous: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(defaultValue);
  const [isHydrated, setIsHydrated] = useState(false);

  // Read localStorage only after mounting.
  useEffect(() => {
    try {
      const storedValue = localStorage.getItem(key);

      if (storedValue !== null) {
        setValue(JSON.parse(storedValue) as T);
      }
    } catch (error) {
      console.error(
        `Unable to read persistent state for "${key}":`,
        error
      );
    } finally {
      setIsHydrated(true);
    }
  }, [key]);

  // Update React state and persist the new value.
  const updateValue = useCallback(
    (nextValue: T | ((previous: T) => T)) => {
      setValue((previous) => {
        const resolvedValue =
          typeof nextValue === "function"
            ? (nextValue as (previous: T) => T)(previous)
            : nextValue;

        try {
          localStorage.setItem(
            key,
            JSON.stringify(resolvedValue)
          );
        } catch (error) {
          console.error(
            `Unable to save persistent state for "${key}":`,
            error
          );
        }

        return resolvedValue;
      });
    },
    [key]
  );

  return [value, updateValue, isHydrated];
}
const [autoplay, setAutoplay] = useState(
  () =>
    typeof window === "undefined"
      ? true
      : localStorage.getItem("autoplay") !== "false"
);
const [focusMode, setFocusMode] = useState(
  () =>
    typeof window === "undefined"
      ? false
      : localStorage.getItem("focusMode") === "true"
);

import { renderHook, act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { usePersistentState } from "./usePersistentState";

describe("usePersistentState", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts with the default value", () => {
    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    expect(result.current[0]).toBe(false);
  });

  it("loads the stored preference after mounting", async () => {
    localStorage.setItem("focusMode", "true");

    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    await waitFor(() => {
      expect(result.current[0]).toBe(true);
    });
  });

  it("persists updated preferences", async () => {
    const { result } = renderHook(() =>
      usePersistentState("autoplay", true)
    );

    act(() => {
      result.current[1](false);
    });

    expect(result.current[0]).toBe(false);
    expect(localStorage.getItem("autoplay")).toBe("false");
  });

  it("supports functional updates", async () => {
    const { result } = renderHook(() =>
      usePersistentState("counter", 0)
    );

    act(() => {
      result.current[1]((previous) => previous + 1);
    });

    expect(result.current[0]).toBe(1);
    expect(localStorage.getItem("counter")).toBe("1");
  });

  it("handles invalid stored JSON safely", async () => {
    localStorage.setItem("focusMode", "invalid-json");

    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    await waitFor(() => {
      expect(result.current[2]).toBe(true);
    });

    expect(result.current[0]).toBe(false);
  });
});

import { renderHook, act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { usePersistentState } from "./usePersistentState";

describe("usePersistentState", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts with the default value", () => {
    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    expect(result.current[0]).toBe(false);
  });

  it("loads the stored preference after mounting", async () => {
    localStorage.setItem("focusMode", "true");

    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    await waitFor(() => {
      expect(result.current[0]).toBe(true);
    });
  });

  it("persists updated preferences", async () => {
    const { result } = renderHook(() =>
      usePersistentState("autoplay", true)
    );

    act(() => {
      result.current[1](false);
    });

    expect(result.current[0]).toBe(false);
    expect(localStorage.getItem("autoplay")).toBe("false");
  });

  it("supports functional updates", async () => {
    const { result } = renderHook(() =>
      usePersistentState("counter", 0)
    );

    act(() => {
      result.current[1]((previous) => previous + 1);
    });

    expect(result.current[0]).toBe(1);
    expect(localStorage.getItem("counter")).toBe("1");
  });

  it("handles invalid stored JSON safely", async () => {
    localStorage.setItem("focusMode", "invalid-json");

    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    await waitFor(() => {
      expect(result.current[2]).toBe(true);
    });

    expect(result.current[0]).toBe(false);
  });
});

import { renderHook, act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { usePersistentState } from "./usePersistentState";

describe("usePersistentState", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts with the default value", () => {
    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    expect(result.current[0]).toBe(false);
  });

  it("loads the stored preference after mounting", async () => {
    localStorage.setItem("focusMode", "true");

    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    await waitFor(() => {
      expect(result.current[0]).toBe(true);
    });
  });

  it("persists updated preferences", async () => {
    const { result } = renderHook(() =>
      usePersistentState("autoplay", true)
    );

    act(() => {
      result.current[1](false);
    });

    expect(result.current[0]).toBe(false);
    expect(localStorage.getItem("autoplay")).toBe("false");
  });

  it("supports functional updates", async () => {
    const { result } = renderHook(() =>
      usePersistentState("counter", 0)
    );

    act(() => {
      result.current[1]((previous) => previous + 1);
    });

    expect(result.current[0]).toBe(1);
    expect(localStorage.getItem("counter")).toBe("1");
  });

  it("handles invalid stored JSON safely", async () => {
    localStorage.setItem("focusMode", "invalid-json");

    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    await waitFor(() => {
      expect(result.current[2]).toBe(true);
    });

    expect(result.current[0]).toBe(false);
  });
});

import { renderHook, act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { usePersistentState } from "./usePersistentState";

describe("usePersistentState", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts with the default value", () => {
    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    expect(result.current[0]).toBe(false);
  });

  it("loads the stored preference after mounting", async () => {
    localStorage.setItem("focusMode", "true");

    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    await waitFor(() => {
      expect(result.current[0]).toBe(true);
    });
  });

  it("persists updated preferences", async () => {
    const { result } = renderHook(() =>
      usePersistentState("autoplay", true)
    );

    act(() => {
      result.current[1](false);
    });

    expect(result.current[0]).toBe(false);
    expect(localStorage.getItem("autoplay")).toBe("false");
  });

  it("supports functional updates", async () => {
    const { result } = renderHook(() =>
      usePersistentState("counter", 0)
    );

    act(() => {
      result.current[1]((previous) => previous + 1);
    });

    expect(result.current[0]).toBe(1);
    expect(localStorage.getItem("counter")).toBe("1");
  });

  it("handles invalid stored JSON safely", async () => {
    localStorage.setItem("focusMode", "invalid-json");

    const { result } = renderHook(() =>
      usePersistentState("focusMode", false)
    );

    await waitFor(() => {
      expect(result.current[2]).toBe(true);
    });

    expect(result.current[0]).toBe(false);
  });
});
import { isAxiosError } from "axios";

// Inside your LearnPage component

const handleMarkComplete = async (lessonId: string) => {
  try {
    await lessonsApi.markComplete(lessonId);

    // Successful completion
    // Keep your existing success-state and lesson-progress logic here.
    
  } catch (err: unknown) {
    // Only queue requests that failed without receiving an HTTP response.
    if (isAxiosError(err) && !err.response) {
      try {
        await queueProgressUpdate(lessonId);

        setError(
          "Could not reach the server. Your progress has been saved offline and will sync when you're back online."
        );
      } catch {
        setError(
          "Could not reach the server, and your progress could not be saved offline."
        );
      }

      return;
    }

    // HTTP errors must never be queued.
    const serverMessage = isAxiosError(err)
      ? err.response?.data?.message
      : undefined;

    setError(
      typeof serverMessage === "string"
        ? serverMessage
        : "Unable to mark this lesson as complete. Please try again."
    );
  }
};
