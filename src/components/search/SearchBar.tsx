'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Loader2, BookOpen, FolderOpen, User, TrendingUp, Clock, Bookmark, Trash2 } from 'lucide-react';
import { useSearchStore, type RecentSearch, type SavedSearch } from '@/lib/hooks/use-search-store';
import { cn } from '@/lib/utils';
import type { Course } from '@/types';

const SAMPLE_CATEGORIES = [
  'Tailoring',
  'Baking',
  'Photography',
  'Makeup Artistry',
  'Hairstyling',
  'Nail Technology',
];

// Shown in the dropdown's empty (unfocused-typing) state.
const TRENDING_CATEGORIES = ['Tailoring', 'Baking', 'Photography', 'Makeup Artistry'];

/** Pause after the last keystroke before a search is committed. */
export const SEARCH_DEBOUNCE_MS = 250;

type SuggestionType = 'course' | 'category' | 'instructor';

interface Suggestion {
  type: SuggestionType;
  id: string;
  label: string;
  subtitle?: string;
  data: Course | string;
}

const TYPE_META: Record<SuggestionType, { icon: React.ReactNode; badge: string }> = {
  course: { icon: <BookOpen className="h-4 w-4 text-hamplard-primary" />, badge: 'Course' },
  category: { icon: <FolderOpen className="h-4 w-4 text-hamplard-primary" />, badge: 'Category' },
  instructor: { icon: <User className="h-4 w-4 text-hamplard-primary" />, badge: 'Instructor' },
};

interface SearchBarProps {
  onSearch?: (query: string) => void;
  placeholder?: string;
  showSuggestions?: boolean;
  courses?: Course[];
  isLoading?: boolean;
}

export function SearchBar({
  onSearch,
  placeholder = 'Search courses, instructors, categories...',
  showSuggestions = true,
  courses = [],
  isLoading = false,
}: SearchBarProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const {
    query,
    setQuery,
    recentSearches,
    savedSearches,
    addRecentSearch,
    clearHistory,
    saveSearch,
    removeSavedSearch,
  } = useSearchStore();
  const [localQuery, setLocalQuery] = useState(query);
  // Only the debounced query drives suggestions and the shared search store,
  // so rapid typing does not fire a search (or request) per keystroke.
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Aborts the previously committed search whenever a newer one supersedes it.
  const searchAbortRef = useRef<AbortController | null>(null);

  const cancelPendingSearch = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  };

  /** Commits a query immediately, cancelling any pending/in-flight search. */
  const commitSearch = (value: string) => {
    cancelPendingSearch();
    searchAbortRef.current?.abort();
    searchAbortRef.current = new AbortController();
    setDebouncedQuery(value);
    setQuery(value);
  };

  useEffect(() => {
    cancelPendingSearch();
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      searchAbortRef.current?.abort();
      searchAbortRef.current = new AbortController();
      setDebouncedQuery(localQuery);
      setQuery(localQuery);
    }, SEARCH_DEBOUNCE_MS);
    return cancelPendingSearch;
    // setQuery is a stable store action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localQuery]);

  useEffect(
    () => () => {
      cancelPendingSearch();
      searchAbortRef.current?.abort();
    },
    [],
  );

  const suggestions = useMemo<Suggestion[]>(() => {
    if (!debouncedQuery.trim() || !showSuggestions) return [];

    const queryLower = debouncedQuery.toLowerCase();

    const categorySuggestions: Suggestion[] = SAMPLE_CATEGORIES.filter((cat) =>
      cat.toLowerCase().includes(queryLower),
    )
      .slice(0, 3)
      .map((cat) => ({ type: 'category', id: `cat-${cat}`, label: cat, data: cat }));

    const courseSuggestions: Suggestion[] = courses
      .filter(
        (course) =>
          course.title.toLowerCase().includes(queryLower) ||
          course.instructor?.name?.toLowerCase().includes(queryLower),
      )
      .slice(0, 5)
      .map((course) => ({
        type: 'course',
        id: `course-${course.id}`,
        label: course.title,
        subtitle: course.instructor?.name || 'Hamplard Instructor',
        data: course,
      }));

    // Unique instructors whose name matches.
    const seenInstructors = new Set<string>();
    const instructorSuggestions: Suggestion[] = [];
    for (const course of courses) {
      const name = course.instructor?.name;
      if (!name || seenInstructors.has(name)) continue;
      if (name.toLowerCase().includes(queryLower)) {
        seenInstructors.add(name);
        instructorSuggestions.push({
          type: 'instructor',
          id: `instructor-${name}`,
          label: name,
          subtitle: 'Instructor',
          data: name,
        });
      }
      if (instructorSuggestions.length >= 2) break;
    }

    return [...categorySuggestions, ...instructorSuggestions, ...courseSuggestions];
  }, [debouncedQuery, showSuggestions, courses]);

  // Trending categories shown when the input is empty but focused.
  const showTrending = isOpen && !localQuery.trim() && showSuggestions;
  const hasQuery = Boolean(localQuery.trim());

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Update the input immediately; the search itself is debounced above.
    setLocalQuery(value);
    setIsOpen(true);
    setSelectedIndex(-1);
  };

  const handleClear = () => {
    setLocalQuery('');
    commitSearch('');
    setIsOpen(false);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  /** Records the given text in the recent-search history. */
  const recordRecentSearch = (value: string) => {
    commitSearch(value);
    addRecentSearch();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localQuery.trim()) {
      recordRecentSearch(localQuery);
      onSearch?.(localQuery);
      router.push(`/search?q=${encodeURIComponent(localQuery)}`);
      setIsOpen(false);
    }
  };

  const handleSuggestionSelect = (suggestion: Suggestion) => {
    if (suggestion.type === 'course') {
      router.push(`/dashboard/courses/${(suggestion.data as Course).id}`);
    } else if (suggestion.type === 'instructor') {
      setLocalQuery(suggestion.label);
      recordRecentSearch(suggestion.label);
      router.push(`/search?q=${encodeURIComponent(suggestion.label)}`);
    } else {
      setLocalQuery(suggestion.label);
      recordRecentSearch(suggestion.label);
      router.push(`/search?category=${encodeURIComponent(suggestion.label)}`);
    }
    setIsOpen(false);
  };

  const handleTrendingSelect = (category: string) => {
    setLocalQuery(category);
    recordRecentSearch(category);
    router.push(`/search?category=${encodeURIComponent(category)}`);
    setIsOpen(false);
  };

  const handleRecentSelect = (recent: RecentSearch) => {
    setLocalQuery(recent.query);
    recordRecentSearch(recent.query);
    onSearch?.(recent.query);
    router.push(`/search?q=${encodeURIComponent(recent.query)}`);
    setIsOpen(false);
  };

  const handleSavedSelect = (saved: SavedSearch) => {
    setLocalQuery(saved.query);
    recordRecentSearch(saved.query);
    onSearch?.(saved.query);
    const params = new URLSearchParams({ q: saved.query });
    router.push(`/search?${params.toString()}`);
    setIsOpen(false);
  };

  const handleSaveCurrentSearch = () => {
    if (!localQuery.trim()) return;
    saveSearch(localQuery);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) {
      if (e.key === 'Enter') handleSubmit(e as unknown as React.FormEvent);
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0) {
          handleSuggestionSelect(suggestions[selectedIndex]);
        } else {
          handleSubmit(e as unknown as React.FormEvent);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSelectedIndex(-1);
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const showResultsDropdown = isOpen && hasQuery;

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-5 w-5 text-ink-400" />
          <input
            ref={inputRef}
            type="text"
            value={localQuery}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsOpen(true)}
            placeholder={placeholder}
            className={cn(
              'w-full rounded-lg border bg-white py-2.5 pl-10 pr-10 text-sm transition-all',
              'text-ink-900 placeholder:text-ink-400',
              'border-ink-200 focus:border-hamplard-primary focus:outline-none focus:ring-2 focus:ring-hamplard-primary/20',
            )}
            aria-autocomplete="list"
            aria-expanded={isOpen}
            role="combobox"
            aria-controls="search-suggestions"
          />

          {isLoading && (
            <Loader2 className="absolute right-3 h-5 w-5 animate-spin text-hamplard-primary" />
          )}

          {localQuery && !isLoading && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-3 rounded p-1 transition-colors hover:bg-ink-100"
              aria-label="Clear search"
            >
              <X className="h-4 w-4 text-ink-400" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Empty state — recent searches, saved searches, trending categories */}
        {showTrending && (
          <div
            id="search-suggestions"
            className="absolute z-50 mt-2 w-full overflow-hidden rounded-lg border border-ink-200 bg-white shadow-lg"
          >
            {recentSearches.length > 0 && (
              <div className="border-b border-ink-100 p-2">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-400">
                    <Clock className="h-3.5 w-3.5" />
                    Recent
                  </span>
                  <button
                    type="button"
                    onClick={clearHistory}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Clear history
                  </button>
                </div>
                {recentSearches.slice(0, 5).map((recent) => (
                  <button
                    key={`${recent.query}-${recent.timestamp}`}
                    type="button"
                    onClick={() => handleRecentSelect(recent)}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-ink-700 transition-colors hover:bg-ink-50"
                  >
                    <Clock className="h-3.5 w-3.5 text-ink-400" />
                    <span className="truncate">{recent.query}</span>
                  </button>
                ))}
              </div>
            )}

            {savedSearches.length > 0 && (
              <div className="border-b border-ink-100 p-2">
                <span className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
                  <Bookmark className="h-3.5 w-3.5" />
                  Saved searches
                </span>
                {savedSearches.map((saved) => (
                  <div key={saved.id} className="group flex items-center">
                    <button
                      type="button"
                      onClick={() => handleSavedSelect(saved)}
                      className="flex flex-1 items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-ink-700 transition-colors hover:bg-ink-50"
                    >
                      <Bookmark className="h-3.5 w-3.5 text-hamplard-primary" />
                      <span className="truncate">{saved.query}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedSearch(saved.id)}
                      className="rounded p-1 text-ink-400 opacity-0 transition-opacity hover:bg-ink-100 hover:text-ink-700 group-hover:opacity-100"
                      aria-label={`Remove saved search ${saved.query}`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="p-2">
              <span className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
                <TrendingUp className="h-3.5 w-3.5" />
                Trending
              </span>
              {TRENDING_CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleTrendingSelect(category)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-ink-700 transition-colors hover:bg-ink-50"
                >
                  <TrendingUp className="h-3.5 w-3.5 text-ink-400" />
                  <span className="truncate">{category}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results dropdown */}
        {showResultsDropdown && (
          <div
            id="search-suggestions"
            className="absolute z-50 mt-2 w-full overflow-hidden rounded-lg border border-ink-200 bg-white shadow-lg"
          >
            {suggestions.length > 0 ? (
              <ul role="listbox" className="max-h-80 overflow-y-auto py-1">
                {suggestions.map((suggestion, index) => {
                  const meta = TYPE_META[suggestion.type];
                  return (
                    <li key={suggestion.id} role="option" aria-selected={index === selectedIndex}>
                      <button
                        type="button"
                        onClick={() => handleSuggestionSelect(suggestion)}
                        onMouseEnter={() => setSelectedIndex(index)}
                        className={cn(
                          'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors',
                          index === selectedIndex ? 'bg-ink-50' : 'hover:bg-ink-50',
                        )}
                      >
                        {meta.icon}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-ink-900">
                            {suggestion.label}
                          </span>
                          {suggestion.subtitle && (
                            <span className="block truncate text-xs text-ink-400">
                              {suggestion.subtitle}
                            </span>
                          )}
                        </span>
                        <span className="rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-ink-500">
                          {meta.badge}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="px-3 py-4 text-center text-sm text-ink-400">
                No results for “{debouncedQuery}”
              </div>
            )}

            <div className="border-t border-ink-100 p-2">
              <button
                type="button"
                onClick={handleSaveCurrentSearch}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-hamplard-primary transition-colors hover:bg-ink-50"
              >
                <Bookmark className="h-3.5 w-3.5" />
                Save this search
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
