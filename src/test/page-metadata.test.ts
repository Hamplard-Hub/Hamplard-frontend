import { describe, expect, it } from 'vitest';
import { metadata as contactMetadata } from '@/app/contact/layout';
import { metadata as privacyMetadata } from '@/app/privacy/layout';
import { metadata as teachMetadata } from '@/app/teach/layout';
import { metadata as teamsMetadata } from '@/app/teams/layout';
import { metadata as termsMetadata } from '@/app/terms/layout';
import { absoluteUrl } from '@/lib/seo';

const pages = [
  { path: '/privacy', metadata: privacyMetadata },
  { path: '/terms', metadata: termsMetadata },
  { path: '/teach', metadata: teachMetadata },
  { path: '/teams', metadata: teamsMetadata },
  { path: '/contact', metadata: contactMetadata },
];

describe('page metadata', () => {
  it('uses defined, unique titles instead of the generic site title', () => {
    const titles = pages.map(({ metadata }) => metadata.title);

    expect(
      titles.every((title) => typeof title === "string" && title.length > 0),
    ).toBe(true);
    expect(new Set(titles).size).toBe(pages.length);
    expect(titles).not.toContain('Hamplard');
  });

  it('sets canonical and Open Graph URLs for each route', () => {
    for (const { path, metadata } of pages) {
      const url = absoluteUrl(path);

      expect(metadata.alternates?.canonical).toBe(url);
      expect(metadata.openGraph?.url).toBe(url);
    }
  });

  it('uses non-empty, unique descriptions', () => {
    const descriptions = pages.map(({ metadata }) => metadata.description);

    expect(
      descriptions.every(
        (description) =>
          typeof description === "string" && description.trim().length > 0,
      ),
    ).toBe(true);
    expect(new Set(descriptions).size).toBe(pages.length);
  });
});
