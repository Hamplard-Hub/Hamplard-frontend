#!/usr/bin/env node
/**
 * CI guard for contract spec drift.
 *
 * Fails (exit 1) when:
 *   1. contracts/hamplard.spec.json changed but
 *      src/lib/stellar/generated/hamplard-contract.ts was not regenerated, or
 *   2. the spec itself is missing / invalid, or
 *   3. someone hand-rolls `xdr.ScVal` arguments outside the generated bindings.
 *
 * Dependency-free on purpose: it runs in CI before (or without) `npm install`.
 *
 * Usage:
 *   node scripts/check-contract-spec-drift.mjs
 *   npm run spec:check
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BINDINGS_FILE,
  BINDINGS_REL,
  SPEC_REL,
  SpecError,
  renderFromSpec,
  specSha256,
} from './generate-contract-bindings.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');

/** Building ScVal arguments anywhere outside `generated/` defeats the bindings. */
const HAND_ROLLED_SCVAL = /(nativeToScVal\s*\(|\.toScVal\s*\(|\bscv[A-Z]\w*\s*\()/;

/** Line prefixes that are comments (a doc line may mention `nativeToScVal(`). */
const isCommentLine = (line) => /^\s*(\/\/|\/\*|\*)/.test(line);

const problems = [];

// ---------------------------------------------------------------------------
// 1 + 2: the committed bindings must be exactly what the pinned spec generates
// ---------------------------------------------------------------------------
try {
  const { spec, output } = renderFromSpec();

  if (!existsSync(BINDINGS_FILE)) {
    problems.push(
      `${BINDINGS_REL} does not exist.\n` +
        `       Run \`npm run spec:generate\` and commit ${SPEC_REL} together with the generated file.`,
    );
  } else {
    // Normalise line endings first: on Windows checkouts (core.autocrlf) git
    // writes CRLF while the generator always emits LF, which is not drift.
    const normalize = (text) => text.replace(/\r\n/g, '\n');
    const committed = normalize(readFileSync(BINDINGS_FILE, 'utf8'));
    if (committed !== normalize(output)) {
      const embeddedVersion = /SPEC_VERSION = '([^']*)'/.exec(committed)?.[1] ?? 'unknown';
      const embeddedHash = /SPEC_SHA256 = '([^']*)'/.exec(committed)?.[1] ?? 'unknown';
      const currentHash = specSha256(spec);
      problems.push(
        `${SPEC_REL} and ${BINDINGS_REL} have drifted apart.\n` +
          `       committed bindings: spec ${embeddedVersion}, sha256 ${embeddedHash}\n` +
          `       current spec      : spec ${spec.specVersion}, sha256 ${currentHash}\n` +
          `       Run \`npm run spec:generate\` and commit both files together.`,
      );
    } else {
      process.stdout.write(`[ok] bindings match ${SPEC_REL} (spec ${spec.specVersion}, sha256 ${specSha256(spec)})\n`);
    }
  }
} catch (err) {
  if (err instanceof SpecError) {
    problems.push(`${SPEC_REL} is invalid: ${err.message}`);
  } else {
    throw err;
  }
}

// ---------------------------------------------------------------------------
// 3: no hand-rolled ScVal construction in src/ (generated code + tests exempt)
// ---------------------------------------------------------------------------
const scanned = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'generated' || entry.name === 'node_modules') continue;
      walk(full);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec)\.tsx?$/.test(entry.name)) {
      scanned.push(full);
    }
  }
};
walk(SRC_DIR);

const offenders = [];
for (const file of scanned) {
  readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .forEach((line, index) => {
      if (isCommentLine(line) || !HAND_ROLLED_SCVAL.test(line)) return;
      offenders.push(`       ${path.relative(ROOT_DIR, file).split(path.sep).join('/')}:${index + 1}: ${line.trim()}`);
    });
}

if (offenders.length > 0) {
  problems.push(
    'hand-rolled xdr.ScVal construction found — contract arguments must come from the generated bindings:\n' +
      offenders.join('\n') +
      '\n       Move the entry point into contracts/hamplard.spec.json and run `npm run spec:generate`.',
  );
} else {
  process.stdout.write(`[ok] no hand-rolled xdr.ScVal construction in src/ (${scanned.length} files scanned)\n`);
}

// ---------------------------------------------------------------------------
if (problems.length > 0) {
  for (const problem of problems) process.stderr.write(`[fail] ${problem}\n`);
  process.exit(1);
}

process.stdout.write('[ok] contract spec and generated bindings are in sync\n');
