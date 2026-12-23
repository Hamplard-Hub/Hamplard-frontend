import type { MetadataRoute } from 'next';
import {
  getBundlesForSitemap,
  getCategoriesForSitemap,
  getCoursesForSitemap,
  getInstructorsForSitemap,
} from '@/lib/api/server';
import { instructorPath } from '@/lib/instructors';
import { absoluteUrl, BLOG_POSTS, PUBLIC_ROUTES } from '@/lib/seo';

/** Regenerate the sitemap hourly rather than pinning it at build time. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = PUBLIC_ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  // Resolves to [] when the API is unreachable, so a backend outage degrades the
  // sitemap to its static routes instead of failing the request.
  const [categories, courses, instructors, bundles] = await Promise.all([
    getCategoriesForSitemap(),
    getCoursesForSitemap(),
    getInstructorsForSitemap(),
    getBundlesForSitemap(),
  ]);

  const blogRoutes: MetadataRoute.Sitemap = BLOG_POSTS.map((post) => ({
    url: absoluteUrl(`/blog/${post.slug}`),
    lastModified: new Date(post.publishedAt),
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((category) => ({
    url: absoluteUrl(`/courses?category=${encodeURIComponent(category.name)}`),
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  const courseRoutes: MetadataRoute.Sitemap = courses.map((course) => ({
    url: absoluteUrl(`/courses/${course.id}`),
    lastModified: course.updatedAt ? new Date(course.updatedAt) : now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const instructorRoutes: MetadataRoute.Sitemap = instructors.map((instructor) => ({
    url: absoluteUrl(instructorPath(instructor.id)),
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  const bundleRoutes: MetadataRoute.Sitemap = bundles.map((bundle) => ({
    url: absoluteUrl(`/bundles/${encodeURIComponent(bundle.slug)}`),
    lastModified: bundle.updatedAt ? new Date(bundle.updatedAt) : now,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  return [
    ...staticRoutes,
    ...blogRoutes,
    ...categoryRoutes,
    ...courseRoutes,
    ...instructorRoutes,
    ...bundleRoutes,
  ];
}
