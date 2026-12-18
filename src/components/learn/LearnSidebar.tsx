'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Check, Play, Clock, Search, X, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMobileDrawerFocusTrap } from '@/lib/hooks/use-focus-trap';
import { useToast } from '@/lib/hooks/use-toast';
import type { CourseModule, Lesson } from '@/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatSectionDuration(totalSecs: number): string {
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

function formatLectureDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatReleaseDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  } catch {
    return dateStr;
  }
}

export function getModuleLockInfo(
  module: CourseModule,
  moduleIndex: number,
  allModules: CourseModule[],
  completedLessonIds: Set<string> | string[],
): { isLocked: boolean; reason?: string } {
  const completedSet =
    completedLessonIds instanceof Set
      ? completedLessonIds
      : new Set(completedLessonIds);

  // 1. Release date lock (drip content)
  if (module.releaseDate) {
    const releaseTime = new Date(module.releaseDate).getTime();
    if (!isNaN(releaseTime) && releaseTime > Date.now()) {
      return {
        isLocked: true,
        reason: `Available on ${formatReleaseDate(module.releaseDate)}`,
      };
    }
  }

  // 2. Prerequisite module lock
  const requiresPrereq =
    module.unlockRule === 'prerequisite' ||
    Boolean(module.prerequisiteModuleId);

  if (requiresPrereq) {
    let prereqModule: CourseModule | undefined;
    if (module.prerequisiteModuleId) {
      prereqModule = allModules.find((m) => m.id === module.prerequisiteModuleId);
    } else if (moduleIndex > 0) {
      prereqModule = allModules[moduleIndex - 1];
    }

    if (prereqModule) {
      const isPrereqComplete =
        prereqModule.lessons.length > 0 &&
        prereqModule.lessons.every((l) => completedSet.has(l.id));

      if (!isPrereqComplete) {
        const prereqName = prereqModule.title?.match(/^module\s*\d+/i)
          ? prereqModule.title
          : `Module ${prereqModule.position ?? moduleIndex}`;

        return {
          isLocked: true,
          reason: `Unlocks after ${prereqName}`,
        };
      }
    }
  }

  return { isLocked: false };
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface LearnSidebarProps {
  modules: CourseModule[];
  currentLessonId?: string;
  completedLessonIds?: string[];
  onSelectLesson?: (lessonId: string) => void;
  onLockedLessonClick?: (lessonId: string, reason?: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function LearnSidebar({
  modules,
  currentLessonId,
  completedLessonIds = [],
  onSelectLesson,
  onLockedLessonClick,
}: LearnSidebarProps) {
  let toast: ReturnType<typeof useToast> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    toast = useToast();
  } catch {
    toast = null;
  }
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    // Auto-expand the section containing the current lesson
    if (modules.length > 0 && currentLessonId) {
      const section = modules.find((m) =>
        m.lessons.some((l) => l.id === currentLessonId),
      );
      if (section) return new Set([section.id]);
    }
    return modules.length > 0 ? new Set([modules[0].id]) : new Set();
  });

  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  const lessonButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useMobileDrawerFocusTrap({
    isOpen: isMobile && drawerOpen,
    containerRef: drawerRef,
    triggerRef: drawerTriggerRef,
    onClose: closeDrawer,
  });

  // Detect mobile viewport
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const completedSet = useMemo(() => new Set(completedLessonIds), [completedLessonIds]);

  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const filteredModules = useMemo(
    () => modules
      .map((module) => ({
        ...module,
        lessons: normalizedSearch
          ? module.lessons.filter((lesson) => lesson.title.toLocaleLowerCase().includes(normalizedSearch))
          : module.lessons,
      }))
      .filter((module) => module.lessons.length > 0),
    [modules, normalizedSearch],
  );
  const visibleLessonIds = useMemo(
    () => filteredModules.flatMap((module) => module.lessons.map((lesson) => lesson.id)),
    [filteredModules],
  );
  const currentLesson = useMemo(
    () => modules.flatMap((module) => module.lessons).find((lesson) => lesson.id === currentLessonId),
    [currentLessonId, modules],
  );

  const stats = useMemo(() => {
    let totalLectures = 0;
    let totalDurationSecs = 0;
    let completedCount = 0;
    for (const mod of modules) {
      totalLectures += mod.lessons.length;
      for (const lesson of mod.lessons) {
        totalDurationSecs += lesson.videoDuration ?? 0;
        if (completedSet.has(lesson.id)) completedCount++;
      }
    }
    return { totalLectures, totalDurationSecs, completedCount };
  }, [modules, completedSet]);

  const allExpanded = expandedIds.size === modules.length;

  const toggleSection = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    if (allExpanded) setExpandedIds(new Set());
    else setExpandedIds(new Set(modules.map((m) => m.id)));
  }, [allExpanded, modules]);

  const handleSelectLesson = useCallback(
    (lessonId: string, isLocked = false, lockReason = '') => {
      if (isLocked) {
        if (toast) {
          toast.warning({
            title: 'Lesson Locked',
            description: lockReason || 'This lesson is currently locked.',
          });
        }
        onLockedLessonClick?.(lessonId, lockReason);
        return;
      }
      onSelectLesson?.(lessonId);
      if (isMobile) closeDrawer();
    },
    [onSelectLesson, onLockedLessonClick, isMobile, toast, closeDrawer],
  );

  const handleLessonKeyDown = useCallback((event: React.KeyboardEvent<HTMLButtonElement>, lessonId: string) => {
    const currentIndex = visibleLessonIds.indexOf(lessonId);
    if (currentIndex === -1) return;

    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') nextIndex = Math.min(currentIndex + 1, visibleLessonIds.length - 1);
    if (event.key === 'ArrowUp') nextIndex = Math.max(currentIndex - 1, 0);
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = visibleLessonIds.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      lessonButtonRefs.current.get(visibleLessonIds[nextIndex])?.focus();
    }
  }, [visibleLessonIds]);

  const highlightMatch = (title: string) => {
    if (!normalizedSearch) return title;
    const start = title.toLocaleLowerCase().indexOf(normalizedSearch);
    if (start === -1) return title;
    const end = start + normalizedSearch.length;
    return <>{title.slice(0, start)}<mark className="rounded bg-saffron-200 px-0.5 text-inherit">{title.slice(start, end)}</mark>{title.slice(end)}</>;
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-ink-200 px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-900">Course Curriculum</h2>
          {isMobile && (
            <button
              type="button"
              onClick={closeDrawer}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100 hover:text-ink-700"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex items-center justify-between">
          <p className="text-xs text-ink-500">
            {stats.completedCount}/{stats.totalLectures} completed
          </p>
          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-medium text-hamplard-primary transition-colors hover:text-hamplard-mid"
          >
            {allExpanded ? 'Collapse All' : 'Expand All'}
          </button>
        </div>
        <div className="relative mt-3" role="search">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search lessons"
            aria-label="Search lessons"
            className="w-full rounded-lg border border-ink-200 bg-white py-2 pl-9 pr-8 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-hamplard-primary focus:ring-offset-1"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded text-ink-500 hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary"
              aria-label="Clear lesson search"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Sections */}
      <div className="flex-1 overflow-y-auto divide-y divide-ink-100">
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {currentLesson ? `Now playing: ${currentLesson.title}` : 'No lesson is currently playing.'}
        </p>
        {normalizedSearch && (
          <p className="px-4 py-2 text-xs text-ink-500" aria-live="polite">
            {visibleLessonIds.length} {visibleLessonIds.length === 1 ? 'lesson' : 'lessons'} found
          </p>
        )}
        {filteredModules.map((mod, modIdx) => {
          const isOpen = normalizedSearch ? true : expandedIds.has(mod.id);
          const sectionSecs = mod.lessons.reduce(
            (sum, l) => sum + (l.videoDuration ?? 0),
            0,
          );
          const sectionCompleted = mod.lessons.every((l) => completedSet.has(l.id));
          const lockInfo = getModuleLockInfo(mod, modIdx, modules, completedSet);
          const isModuleLocked = lockInfo.isLocked;

          return (
            <div key={mod.id}>
              {/* Section header */}
              <button
                type="button"
                onClick={() => toggleSection(mod.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-2 bg-ink-50 px-4 py-3 text-left transition-colors hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hamplard-primary"
              >
                <ChevronDown
                  className={cn(
                    'h-4 w-4 flex-shrink-0 text-ink-500 transition-transform duration-200',
                    isOpen && 'rotate-180',
                  )}
                />
                <div className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-ink-900 truncate">
                    {mod.title}
                  </span>
                  <span className="text-xs text-ink-500">
                    {mod.lessons.length} lectures · {formatSectionDuration(sectionSecs)}
                  </span>
                </div>
                {isModuleLocked ? (
                  <div className="flex items-center gap-1.5 flex-shrink-0 text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md text-xs font-medium border border-amber-200">
                    <Lock className="h-3.5 w-3.5" />
                    <span>{lockInfo.reason}</span>
                  </div>
                ) : sectionCompleted ? (
                  <Check className="h-4 w-4 flex-shrink-0 text-emerald-500" />
                ) : null}
              </button>

              {/* Lessons list */}
              {isOpen && (
                <ul className="animate-fade-in" role="listbox" aria-label={`${mod.title} lessons`}>
                  {mod.lessons.map((lesson) => {
                    const isCurrent = lesson.id === currentLessonId;
                    const isCompleted = completedSet.has(lesson.id);

                    return (
                      <li key={lesson.id}>
                        <button
                          type="button"
                          ref={(node) => {
                            if (node) lessonButtonRefs.current.set(lesson.id, node);
                            else lessonButtonRefs.current.delete(lesson.id);
                          }}
                          onClick={() => handleSelectLesson(lesson.id, isModuleLocked, lockInfo.reason)}
                          onKeyDown={(event) => handleLessonKeyDown(event, lesson.id)}
                          role="option"
                          aria-selected={isCurrent}
                          aria-current={isCurrent ? 'true' : undefined}
                          className={cn(
                            'flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hamplard-primary',
                            isCurrent
                              ? 'bg-hamplard-lilac/60 border-l-2 border-hamplard-primary'
                              : 'border-l-2 border-transparent hover:bg-ink-50',
                            isModuleLocked && 'opacity-80 cursor-not-allowed',
                          )}
                        >
                          {isModuleLocked ? (
                            <Lock className="h-4 w-4 flex-shrink-0 text-amber-500" />
                          ) : isCompleted ? (
                            <Check className="h-4 w-4 flex-shrink-0 text-emerald-500" />
                          ) : (
                            <Play
                              className={cn(
                                'h-4 w-4 flex-shrink-0',
                                isCurrent ? 'text-hamplard-primary' : 'text-ink-400',
                              )}
                            />
                          )}
                          <span
                            className={cn(
                              'flex-1 truncate',
                              isCurrent
                                ? 'font-semibold text-hamplard-deep'
                                : isModuleLocked
                                  ? 'text-ink-400'
                                  : isCompleted
                                    ? 'text-ink-600'
                                    : 'text-ink-700',
                            )}
                          >
                            {highlightMatch(lesson.title)}
                          </span>
                          {isModuleLocked && lockInfo.reason ? (
                            <span className="text-[10px] text-amber-600 flex-shrink-0">
                              {lockInfo.reason}
                            </span>
                          ) : lesson.videoDuration && lesson.videoDuration > 0 ? (
                            <span className="flex items-center gap-1 flex-shrink-0 text-xs text-ink-400">
                              <Clock className="h-3 w-3" />
                              {formatLectureDuration(lesson.videoDuration)}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
        {filteredModules.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-ink-500">
            No lessons match “{searchQuery.trim()}”.
          </div>
        )}
      </div>
    </div>
  );

  // Mobile: bottom drawer
  if (isMobile) {
    return (
      <>
        {/* Toggle button */}
        <button
          ref={drawerTriggerRef}
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full bg-hamplard-primary px-4 py-2.5 text-sm font-medium text-white shadow-lg transition-transform hover:bg-hamplard-mid active:scale-95"
          aria-label="Open curriculum"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
        >
          <Play className="h-4 w-4" />
          Curriculum
        </button>

        {/* Overlay */}
        {drawerOpen && (
          <button
            type="button"
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm transition-opacity"
            onClick={closeDrawer}
            tabIndex={-1}
            aria-hidden="true"
          />
        )}

        {/* Drawer */}
        <div
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Course Curriculum"
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 rounded-t-2xl bg-white shadow-2xl transition-transform duration-300 ease-in-out',
            drawerOpen ? 'translate-y-0' : 'invisible translate-y-full',
          )}
          style={{ maxHeight: '80vh' }}
        >
          <div className="flex justify-center pt-2 pb-1">
            <div className="h-1 w-10 rounded-full bg-ink-300" />
          </div>
          {sidebarContent}
        </div>
      </>
    );
  }

  // Desktop: collapsible sidebar
  return (
    <div
      className={cn(
        'relative flex flex-col border-r border-ink-200 bg-white transition-all duration-300 ease-in-out',
        collapsed ? 'w-12' : 'w-72 lg:w-80',
      )}
    >
      {/* Collapse toggle */}
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="absolute -right-3 top-4 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-500 shadow-sm transition-colors hover:bg-ink-50 hover:text-ink-700"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4" />
        ) : (
          <ChevronLeft className="h-4 w-4" />
        )}
      </button>

      {collapsed ? (
        <div className="flex flex-col items-center gap-2 py-4">
          <Play className="h-5 w-5 text-ink-400" />
          <span className="text-[10px] font-medium text-ink-500 rotate-180 writing-mode-vertical">
            Curriculum
          </span>
        </div>
      ) : (
        sidebarContent
      )}
    </div>
  );
}

export default LearnSidebar;
