import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = process.cwd();
const sourceRoot = join(projectRoot, 'src');
const examplePath = join(projectRoot, '.env.example');
const readmePath = join(projectRoot, 'README.md');

function getSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(directory, entry.name);

    if (entry.isDirectory()) {
      if (
        entry.name === '__tests__' ||
        (directory === sourceRoot && entry.name === 'test')
      ) {
        return [];
      }

      return getSourceFiles(entryPath);
    }

    if (
      !entry.isFile() ||
      !/\.(ts|tsx)$/.test(entry.name) ||
      /\.test\./.test(entry.name)
    ) {
      return [];
    }

    return [entryPath];
  });
}

function getSourceEnvironmentVariables(): string[] {
  const variables = new Set<string>();
  const accessPattern =
    /process\.env(?:\.([A-Z][A-Z0-9_]*)|\[\s*(['"])([A-Z][A-Z0-9_]*)\2\s*\])/g;

  for (const filePath of getSourceFiles(sourceRoot)) {
    const source = readFileSync(filePath, 'utf8');

    for (const match of source.matchAll(accessPattern)) {
      const name = match[1] ?? match[3];

      if (name && name !== 'NODE_ENV') {
        variables.add(name);
      }
    }
  }

  return [...variables].sort();
}

function getExampleEnvironmentVariables(): string[] {
  const variables = new Set(
    readFileSync(examplePath, 'utf8')
      .split(/\r?\n/)
      .flatMap((line) => {
        const match = line.match(/^([A-Z][A-Z0-9_]*)=/);
        return match ? [match[1]] : [];
      }),
  );

  return [...variables].sort();
}

describe('environment variable documentation', () => {
  it('keeps .env.example in sync with process.env references in src', () => {
    const sourceVariables = getSourceEnvironmentVariables();
    const exampleVariables = getExampleEnvironmentVariables();
    const missing = sourceVariables.filter(
      (name) => !exampleVariables.includes(name),
    );
    const unused = exampleVariables.filter(
      (name) => !sourceVariables.includes(name),
    );

    expect(
      sourceVariables,
      `Missing from .env.example: ${missing.join(', ') || 'none'}\nUnused in .env.example: ${unused.join(', ') || 'none'}`,
    ).toEqual(exampleVariables);
  });

  it('documents every .env.example key in README.md', () => {
    const readme = readFileSync(readmePath, 'utf8');
    const missing = getExampleEnvironmentVariables().filter(
      (name) => !readme.includes(name),
    );

    expect(
      missing,
      `Missing from README.md: ${missing.join(', ') || 'none'}`,
    ).toEqual([]);
  });
});
