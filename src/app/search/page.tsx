import type { Metadata } from 'next';
import { Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import { SearchBar } from '@/components/search/SearchBar';
import { FilterPanel } from '@/components/search/FilterPanel';
import { FilterDrawer } from '@/components/search/FilterDrawer';
import { ActiveFilterChips } from '@/components/search/ActiveFilterChips';
import { EmptyResults } from '@/components/search/EmptyResults';
import {
  FilterSidebarSkeleton,
  ResultsCountSkeleton,
  ResultsGridSkeleton,
} from '@/components/search/SearchResultsLoadingState';
import { CourseCard } from '@/components/courses/CourseCard';
import { Pagination } from '@/components/ui/Pagination';
import { buildPaginatedMetadata } from '@/lib/seo';
import { coursesApi } from '@/lib/api/services';
import {
  useSearchStore,
  durationToBucket,
  DEFAULT_PRICE_RANGE,
  type DurationBucket,
  type SearchSnapshot,
  type SortOption,
} from '@/lib/hooks/use-search-store';
import type { Category, Course } from '@/types';

type PageProps = {
  searchParams: { page?: string; q?: string };
};

/**
 * Generate SEO metadata for the search page with pagination support.
 * - Canonical URL always points to page 1 (no page parameter)
 * - rel="prev" and rel="next" links for pagination SEO
 * - All URLs are absolute including domain
 */
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const pageParam = searchParams.page;
  const currentPage = pageParam ? parseInt(pageParam, 10) : 1;
  const query = searchParams.q || '';

  // Estimate total pages for search results
  const totalPages = 20;

  const title = query ? `Search: ${query}` : 'Search Courses';
  const description = query
    ? `Search results for "${query}". Find courses across tailoring, baking, photography, and more.`
    : 'Search for courses across all categories. Learn practical skills from expert instructors.';

  return buildPaginatedMetadata({
    title,
    description,
    basePath: '/search',
    currentPage,
    totalPages,
  });
}

'use client';

/** Results per page requested from the API. */
const PAGE_SIZE = 12;
/** Wait this long after the last change before calling the API. */
const SEARCH_DEBOUNCE_MS = 300;

const SORT_VALUES: SortOption[] = ['relevance', 'rating', 'popular', 'newest', 'price-low', 'price-high'];
const DURATION_VALUES: DurationBucket[] = ['short', 'medium', 'long'];

interface SearchUrlState extends SearchSnapshot {
  page: number;
}

/** Reads the query, filters, sort and page from the URL. */
function parseSearchUrl(params: URLSearchParams): SearchUrlState {
  const sort = params.get('sort') as SortOption | null;
  const minPrice = Number(params.get('minPrice'));
  const maxPriceParam = params.get('maxPrice');
  const maxPrice = maxPriceParam === null ? NaN : Number(maxPriceParam);
  const rating = Number(params.get('rating'));
  const page = parseInt(params.get('page') ?? '', 10);

  return {
    query: params.get('q') ?? '',
    sortBy: sort && SORT_VALUES.includes(sort) ? sort : 'relevance',
    selectedCategories: params.getAll('category').filter(Boolean),
    selectedLevels: params.getAll('level').filter(Boolean),
    selectedDurations: params
      .getAll('duration')
      .filter((d): d is DurationBucket => DURATION_VALUES.includes(d as DurationBucket)),
    priceRange: {
      min: Number.isFinite(minPrice) && minPrice > 0 ? minPrice : DEFAULT_PRICE_RANGE.min,
      max: Number.isFinite(maxPrice) && maxPrice >= 0 ? maxPrice : DEFAULT_PRICE_RANGE.max,
    },
    minRating: Number.isFinite(rating) && rating > 0 ? rating : 0,
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

/** Writes the query, filters, sort and page to a query string (defaults left out). */
function buildSearchUrl(state: SearchUrlState): string {
  const params = new URLSearchParams();
  if (state.query.trim()) params.set('q', state.query.trim());
  state.selectedCategories.forEach((c) => params.append('category', c));
  state.selectedLevels.forEach((l) => params.append('level', l));
  state.selectedDurations.forEach((d) => params.append('duration', d));
  if (state.priceRange.min !== DEFAULT_PRICE_RANGE.min) params.set('minPrice', String(state.priceRange.min));
  if (state.priceRange.max !== null) params.set('maxPrice', String(state.priceRange.max));
  if (state.minRating > 0) params.set('rating', String(state.minRating));
  if (state.sortBy !== 'relevance') params.set('sort', state.sortBy);
  if (state.page > 1) params.set('page', String(state.page));
  return params.toString();
}

/**
 * The courses API filters by text, one category and one level. Everything else
 * (several categories or levels, duration, price, rating, sort) is applied to
 * the page of results it returns.
 */
function refineResults(courses: Course[], filters: SearchSnapshot): Course[] {
  let results = [...courses];

  if (filters.selectedCategories.length > 1) {
    results = results.filter((course) => filters.selectedCategories.includes(course.category));
  }
  if (filters.selectedLevels.length > 1) {
    results = results.filter((course) => filters.selectedLevels.includes(course.level));
  }
  if (filters.selectedDurations.length > 0) {
    results = results.filter((course) =>
      filters.selectedDurations.includes(durationToBucket(course.totalDuration)),
    );
  }
  const { priceRange } = filters;
  if (priceRange.min !== DEFAULT_PRICE_RANGE.min || priceRange.max !== DEFAULT_PRICE_RANGE.max) {
    results = results.filter((course) => {
      if (course.price < priceRange.min) return false;
      if (priceRange.max !== null && course.price > priceRange.max) return false;
      return true;
    });
  }
  if (filters.minRating > 0) {
    results = results.filter((course) => (course.rating || 0) >= filters.minRating);
  }

  switch (filters.sortBy) {
    case 'rating':
      results.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      break;
    case 'popular':
      results.sort((a, b) => (b._count?.enrollments || 0) - (a._count?.enrollments || 0));
      break;
    case 'price-low':
      results.sort((a, b) => a.price - b.price);
      break;
    case 'price-high':
      results.sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    case 'relevance':
    default:
      // Keep the API's order.
      break;
  }

  return results;
}

function SearchPageFallback() {
  return (
    <div className="min-h-screen bg-ink-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl animate-pulse space-y-6">
        <div className="h-8 w-48 rounded bg-ink-100" />
        <div className="h-12 w-full rounded-xl bg-ink-100" />
        <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="h-64 rounded-xl bg-ink-100" />
          <div className="space-y-4">
            <div className="h-10 w-40 rounded bg-ink-100" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-56 rounded-xl bg-ink-100" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchPageFallback />}>
      <SearchPageContent />
    </Suspense>
  );
}

function SearchPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlString = searchParams.toString();
  const {
    query,
    setQuery,
    sortBy,
    selectedCategories,
    selectedLevels,
    selectedDurations,
    priceRange,
    minRating,
    applySearch,
    clearFilters,
    activeFilterCount,
  } = useSearchStore();

  const filterCount = activeFilterCount();

  const [currentPage, setCurrentPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [courses, setCourses] = useState<Course[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);

  const filters: SearchSnapshot = useMemo(
    () => ({ query, sortBy, selectedCategories, selectedLevels, selectedDurations, priceRange, minRating }),
    [query, sortBy, selectedCategories, selectedLevels, selectedDurations, priceRange, minRating],
  );
  const filtersKey = buildSearchUrl({ ...filters, page: 1 });

  // The last query string this page wrote, and the filters it last saw, so
  // URL → store and store → URL syncing don't feed back into each other.
  const lastWrittenUrl = useRef<string | null>(null);
  const lastFiltersKey = useRef<string | null>(null);

  // URL → state: on first load and whenever the URL is changed from outside
  // (e.g. the header search links to /search?q=…). A URL without search
  // params keeps the filters remembered from the last visit.
  useEffect(() => {
    if (urlString === lastWrittenUrl.current) return;
    const fromUrl = parseSearchUrl(new URLSearchParams(urlString));
    if (urlString) {
      const { page, ...snapshot } = fromUrl;
      applySearch(snapshot);
      setCurrentPage(page);
      lastFiltersKey.current = buildSearchUrl({ ...snapshot, page: 1 });
    } else {
      lastFiltersKey.current = buildSearchUrl({ ...useSearchStore.getState(), page: 1 });
    }
    setHydrated(true);
  }, [urlString, applySearch]);

  // Back to the first page whenever the result set changes.
  useEffect(() => {
    if (!hydrated) return;
    if (lastFiltersKey.current !== null && lastFiltersKey.current !== filtersKey) {
      setCurrentPage(1);
    }
    lastFiltersKey.current = filtersKey;
  }, [hydrated, filtersKey]);

  // State → URL: keep the query, filters, sort and page shareable.
  useEffect(() => {
    if (!hydrated) return;
    const next = buildSearchUrl({ ...filters, page: currentPage });
    lastWrittenUrl.current = next;
    if (next !== urlString) {
      router.replace(next ? `/search?${next}` : '/search', { scroll: false });
    }
    // urlString is left out on purpose: only state changes should write the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, filtersKey, currentPage, router]);

  // Categories come from the API, not from the current page of results.
  useEffect(() => {
    let cancelled = false;
    coursesApi
      .getCategories()
      .then((data) => {
        if (!cancelled) setCategories(data ?? []);
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Results: debounced call to the courses search endpoint.
  const searchText = query.trim();
  const apiCategory = selectedCategories.length === 1 ? selectedCategories[0] : undefined;
  const apiLevel = selectedLevels.length === 1 ? selectedLevels[0] : undefined;

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const timeoutId = window.setTimeout(() => {
      coursesApi
        .list({
          search: searchText || undefined,
          category: apiCategory,
          level: apiLevel,
          page: currentPage,
          limit: PAGE_SIZE,
        })
        .then((response) => {
          if (cancelled) return;
          setCourses(response?.data ?? []);
          setTotal(response?.meta?.total ?? 0);
          setTotalPages(response?.meta?.totalPages ?? 0);
        })
        .catch(() => {
          if (cancelled) return;
          setCourses([]);
          setTotal(0);
          setTotalPages(0);
          setError("We couldn't load search results. Please try again.");
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [hydrated, searchText, apiCategory, apiLevel, currentPage, retryCount]);

  const results = useMemo(() => refineResults(courses, filters), [courses, filters]);

  // Filters the API can't apply are applied to the page it returned, so the
  // API's total no longer describes what is shown.
  const refinedOnPage =
    selectedCategories.length > 1 ||
    selectedLevels.length > 1 ||
    selectedDurations.length > 0 ||
    minRating > 0 ||
    priceRange.min !== DEFAULT_PRICE_RANGE.min ||
    priceRange.max !== DEFAULT_PRICE_RANGE.max;
  const resultCount = refinedOnPage ? results.length : total;

  const categoryNames = useMemo(() => categories.map((c) => c.name), [categories]);

  // Terms fed to the "Did you meanâ€¦" spelling suggestion.
  const suggestionDictionary = useMemo(() => {
    const terms = new Set<string>(categoryNames);
    courses.forEach((course) => {
      if (course.instructor?.name) terms.add(course.instructor.name);
    });
    return Array.from(terms);
  }, [categoryNames, courses]);

  const hasActiveFilters = filterCount > 0 || Boolean(query);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-ink-100">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-ink-900">Search Courses</h1>
              <p className="text-sm text-ink-500 mt-1">
                {isLoading ? <ResultsCountSkeleton /> : `${resultCount} course${resultCount !== 1 ? 's' : ''} found`}
              </p>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-6">
            <SearchBar courses={courses} showSuggestions />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
          {/* Sidebar Filters (desktop) */}
          <aside className="hidden lg:col-span-1 lg:block">
            <div className="sticky top-4 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink-900">Filters</h2>
                {hasActiveFilters && (
                  <button
                    onClick={clearFilters}
                    className="text-sm font-medium text-hamplard-mid hover:underline"
                  >
                    Clear all
                  </button>
                )}
              </div>
              {isLoading ? (
                <FilterSidebarSkeleton />
              ) : (
                <FilterPanel courses={courses} categories={categories} />
              )}
            </div>
          </aside>

          {/* Mobile filter drawer */}
          <FilterDrawer
            open={showFilters}
            onClose={() => setShowFilters(false)}
            courses={courses}
            categories={categories}
            resultCount={resultCount}
          />

          {/* Main Content */}
          <main className="lg:col-span-3">
            {/* Mobile Filter Toggle */}
            <div className="mb-6 lg:hidden">
              <button
                type="button"
                onClick={() => setShowFilters(true)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-hamplard-lilac px-4 py-2 text-sm font-medium text-hamplard-deep transition-colors hover:bg-saffron-100"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Show Filters
                {filterCount > 0 && (
                  <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-hamplard-primary px-1.5 text-xs font-semibold text-white">
                    {filterCount}
                  </span>
                )}
              </button>
            </div>

            {/* Active filter chips */}
            {!isLoading && <ActiveFilterChips />}

            {/* Results */}
            {isLoading ? (
              <ResultsGridSkeleton />
            ) : error ? (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
                <p className="text-sm text-red-700">{error}</p>
                <button
                  type="button"
                  onClick={() => setRetryCount((n) => n + 1)}
                  className="mt-3 text-sm font-medium text-hamplard-mid hover:underline"
                >
                  Try again
                </button>
              </div>
            ) : results.length > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 mb-8">
                  {results.map((course, index) => (
                    <CourseCard
                      key={course.id}
                      course={course}
                      priority={index < 3}
                    />
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                    className="py-8 border-t border-ink-100"
                  />
                )}
              </>
            ) : (
              <EmptyResults
                query={query}
                suggestionDictionary={suggestionDictionary}
                suggestedCategories={categoryNames}
                hasActiveFilters={hasActiveFilters}
                onSuggestionSelect={(term) => setQuery(term)}
                onClearFilters={clearFilters}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
