import Link from 'next/link';
import { Search } from 'lucide-react';
import { coursesApi } from '@/lib/api/services';
import { CourseCard } from '@/components/courses/CourseCard';
import type { Course } from '@/types';

export default async function CourseNotFound() {
  let popularCourses: Course[] = [];

  try {
    const response = await coursesApi.list({ limit: 12 });
    popularCourses = [...response.data]
      .sort((a, b) => (b._count?.enrollments ?? 0) - (a._count?.enrollments ?? 0))
      .slice(0, 3);
  } catch (error) {
    console.error('Unable to load course suggestions for the not-found page:', error);
  }

  return (
    <main className="min-h-screen bg-ink-50 px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <section className="mx-auto max-w-2xl text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-saffron-700">
            Course not found
          </p>
          <h1 className="mb-4 font-display text-3xl font-bold text-ink-900 sm:text-4xl">
            Let’s find your next course
          </h1>
          <p className="mb-8 text-ink-600">
            This course may have been removed or its link may have changed. Search our catalog or
            explore some popular courses below.
          </p>
          <form action="/search" method="get" className="mx-auto flex max-w-xl gap-2">
            <label htmlFor="course-search" className="sr-only">
              Search courses
            </label>
            <input
              id="course-search"
              name="q"
              type="search"
              placeholder="Search courses..."
              className="input min-w-0 flex-1"
            />
            <button type="submit" className="btn-primary inline-flex items-center gap-2 px-5">
              <Search className="h-4 w-4" />
              Search
            </button>
          </form>
          <Link
            href="/courses"
            className="mt-5 inline-block text-sm font-medium text-hamplard-primary hover:underline"
          >
            Browse all courses
          </Link>
        </section>

        {popularCourses.length > 0 && (
          <section aria-labelledby="popular-courses-heading" className="mt-14">
            <h2
              id="popular-courses-heading"
              className="mb-6 font-display text-2xl font-bold text-ink-900"
            >
              Popular courses
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {popularCourses.map((course) => (
                <CourseCard key={course.id} course={course} href={`/courses/${course.id}`} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
