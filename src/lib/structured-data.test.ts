import { describe, expect, it } from 'vitest';
import type { Course, Instructor } from '@/types';
import { buildCourseJsonLd, buildInstructorJsonLd, serializeJsonLd } from './structured-data';

const PAYLOAD = '</script><script>alert(1)</script> & <b>\u2028\u2029';

function expectSafe(serialized: string) {
  expect(serialized).not.toContain('<');
  expect(serialized).not.toContain('>');
  expect(serialized).not.toContain('&');
  expect(serialized).not.toContain('\u2028');
  expect(serialized).not.toContain('\u2029');
  expect(serialized).toContain('\\u003c/script\\u003e');
}

describe('serializeJsonLd', () => {
  it('escapes script-breaking characters and round-trips', () => {
    const serialized = serializeJsonLd({ name: PAYLOAD });
    expectSafe(serialized);
    expect(JSON.parse(serialized).name).toBe(PAYLOAD);
  });

  it('escapes a malicious course title', () => {
    const course = {
      id: '1',
      title: PAYLOAD,
      description: PAYLOAD,
      instructor: { name: PAYLOAD },
    } as unknown as Course;
    const serialized = serializeJsonLd(buildCourseJsonLd(course));
    expectSafe(serialized);
    expect(JSON.parse(serialized).name).toBe(PAYLOAD);
  });

  it('escapes a malicious instructor name', () => {
    const instructor = {
      id: '1',
      name: PAYLOAD,
      bio: PAYLOAD,
      headline: null,
      totalCourses: 0,
    } as unknown as Instructor;
    const serialized = serializeJsonLd(buildInstructorJsonLd(instructor));
    expectSafe(serialized);
    expect(JSON.parse(serialized).name).toBe(PAYLOAD);
  });

  it('escapes a malicious blog headline', () => {
    const schema = { '@type': 'Article', headline: PAYLOAD, description: PAYLOAD };
    const serialized = serializeJsonLd(schema);
    expectSafe(serialized);
    expect(JSON.parse(serialized).headline).toBe(PAYLOAD);
  });
});
