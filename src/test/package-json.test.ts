// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findDuplicateObjectKeys } from './json-duplicate-keys';

const raw = readFileSync(path.join(process.cwd(), 'package.json'), 'utf8');

describe('package.json manifest', () => {
  it('contains no duplicate object keys', () => {
    expect(findDuplicateObjectKeys(raw)).toEqual([]);
  });

  it('keeps the single typecheck script intact', () => {
    const pkg = JSON.parse(raw) as { scripts?: Record<string, string> };
    expect(pkg.scripts?.typecheck).toBe('tsc --noEmit');
  });
});

describe('findDuplicateObjectKeys', () => {
  it('detects duplicate keys in the same object', () => {
    expect(findDuplicateObjectKeys('{"a":1,"a":2}')).toEqual(['a']);
  });

  it('detects duplicates in nested objects', () => {
    expect(findDuplicateObjectKeys('{"scripts":{"typecheck":"a","typecheck":"b"}}')).toEqual([
      'typecheck',
    ]);
  });

  it('does not flag the same key in separate sibling objects', () => {
    expect(
      findDuplicateObjectKeys('{"scripts":{"typecheck":"a"},"dependencies":{"typecheck":"b"}}'),
    ).toEqual([]);
  });

  it('ignores array values and escaped quotes inside strings', () => {
    expect(findDuplicateObjectKeys('{"a":["x","y:z"],"b":"say \\"hi\\""}')).toEqual([]);
  });

  it('returns [] for clean JSON', () => {
    expect(findDuplicateObjectKeys('{"name":"x","scripts":{"dev":"next dev"}}')).toEqual([]);
  });
});
