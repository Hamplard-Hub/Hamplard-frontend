#!/usr/bin/env node
/**
 * Generates the typed contract bindings used by `src/lib/stellar/contract.ts`.
 *
 * Source of truth : contracts/hamplard.spec.json   (pinned spec version)
 * Output          : src/lib/stellar/generated/hamplard-contract.ts
 *
 * The generated file embeds the spec version and the SHA-256 of the spec, so
 * `scripts/check-contract-spec-drift.mjs` (run in CI) can detect a spec change
 * that was not followed by a regeneration.
 *
 * Deliberately dependency-free: plain Node.js, no npm install required.
 *
 * Usage:
 *   node scripts/generate-contract-bindings.mjs
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Pinned contract spec (edit this, then run `npm run spec:generate`). */
export const SPEC_FILE = path.join(ROOT_DIR, 'contracts', 'hamplard.spec.json');
/** Generated bindings — committed, never edited by hand. */
export const BINDINGS_FILE = path.join(ROOT_DIR, 'src', 'lib', 'stellar', 'generated', 'hamplard-contract.ts');

/** Relative paths used in log output (stable across machines). */
export const SPEC_REL = path.relative(ROOT_DIR, SPEC_FILE).split(path.sep).join('/');
export const BINDINGS_REL = path.relative(ROOT_DIR, BINDINGS_FILE).split(path.sep).join('/');

/** Thrown for anything wrong with the spec itself (invalid input, not drift). */
export class SpecError extends Error {}

/**
 * Spec type -> TypeScript type + the expression that builds its `xdr.ScVal`.
 * `v` is substituted with the value expression, `sdk` is the Stellar SDK module.
 *
 * Adding a contract type = adding a row here, then `npm run spec:generate`.
 * Unknown types fail generation loudly instead of emitting wrong encodings.
 */
const SCALAR_TYPES = {
  address: { ts: 'string', encode: (v) => `new sdk.Address(${v}).toScVal()` },
  string: { ts: 'string', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'string' })` },
  symbol: { ts: 'string', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'symbol' })` },
  bool: { ts: 'boolean', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'bool' })` },
  u32: { ts: 'number', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'u32' })` },
  i32: { ts: 'number', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'i32' })` },
  u64: { ts: 'bigint', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'u64' })` },
  i64: { ts: 'bigint', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'i64' })` },
  u128: { ts: 'bigint', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'u128' })` },
  i128: { ts: 'bigint', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'i128' })` },
  bytes: { ts: 'Uint8Array', encode: (v) => `sdk.nativeToScVal(${v}, { type: 'bytes' })` },
};

const NAME_RE = /^[a-z][a-z0-9_]*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;

/** `course_id` -> `courseId` */
export function camelCase(name) {
  return name
    .split('_')
    .filter(Boolean)
    .map((part, index) => (index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)))
    .join('');
}

/** `register_course` -> `RegisterCourse` */
function pascalCase(name) {
  const camel = camelCase(name);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
}

/**
 * Resolves a spec type ("address", "vec<u32>", ...) into a TS type and an
 * encoder expression. Throws `SpecError` for unsupported types.
 */
export function resolveType(specType, where) {
  if (typeof specType !== 'string' || specType.length === 0) {
    throw new SpecError(`${where}: \`type\` must be a non-empty string`);
  }

  const vecMatch = /^vec<(.+)>$/.exec(specType);
  if (vecMatch) {
    const inner = resolveType(vecMatch[1], where);
    return {
      ts: `Array<${inner.ts}>`,
      encode: (v) => `sdk.xdr.ScVal.scvVec(${v}.map((item) => ${inner.encode('item')}))`,
    };
  }

  const scalar = SCALAR_TYPES[specType];
  if (!scalar) {
    throw new SpecError(
      `${where}: unsupported type "${specType}". ` +
        `Supported: ${Object.keys(SCALAR_TYPES).join(', ')}, vec<T>. ` +
        `Add an encoder to SCALAR_TYPES in scripts/generate-contract-bindings.mjs, then run \`npm run spec:generate\`.`,
    );
  }
  return scalar;
}

/** Loads and validates the pinned spec. Throws `SpecError` on bad input. */
export function loadSpec(specFile = SPEC_FILE) {
  if (!existsSync(specFile)) {
    throw new SpecError(`contract spec not found: ${SPEC_REL}`);
  }

  let spec;
  try {
    spec = JSON.parse(readFileSync(specFile, 'utf8'));
  } catch (err) {
    throw new SpecError(`contract spec is not valid JSON: ${err.message}`);
  }

  validateSpec(spec);
  return spec;
}

function validateSpec(spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    throw new SpecError('spec root must be a JSON object');
  }
  if (typeof spec.contract !== 'string' || spec.contract.length === 0) {
    throw new SpecError('`contract` must be a non-empty string');
  }
  if (typeof spec.specVersion !== 'string' || !SEMVER_RE.test(spec.specVersion)) {
    throw new SpecError('`specVersion` must be a semver string such as "1.0.0" (bump it on every interface change)');
  }
  if (!Array.isArray(spec.functions) || spec.functions.length === 0) {
    throw new SpecError('`functions` must be a non-empty array');
  }

  const seenMethods = new Set();
  const seenJsNames = new Set();

  spec.functions.forEach((fn, index) => {
    const where = `functions[${index}]`;
    if (!fn || typeof fn !== 'object' || Array.isArray(fn)) {
      throw new SpecError(`${where} must be an object`);
    }
    if (typeof fn.name !== 'string' || !NAME_RE.test(fn.name)) {
      throw new SpecError(`${where}.name must match ${NAME_RE} (got ${JSON.stringify(fn.name)})`);
    }
    if (seenMethods.has(fn.name)) {
      throw new SpecError(`${where}: duplicate function name "${fn.name}"`);
    }
    seenMethods.add(fn.name);

    const jsName = camelCase(fn.name);
    if (seenJsNames.has(jsName)) {
      throw new SpecError(`${where}: "${fn.name}" collides with another function name after camelCase conversion`);
    }
    seenJsNames.add(jsName);

    if (fn.returns !== undefined && fn.returns !== 'void') {
      throw new SpecError(
        `${where}: returns "${fn.returns}" is not supported yet — only "void" is implemented. ` +
          `Extend scripts/generate-contract-bindings.mjs with a result decoder, then regenerate.`,
      );
    }
    if (!Array.isArray(fn.params)) {
      throw new SpecError(`${where}.params must be an array (use [] when the entry point takes no arguments)`);
    }

    const seenParams = new Set();
    fn.params.forEach((param, paramIndex) => {
      const paramWhere = `${where}.params[${paramIndex}]`;
      if (!param || typeof param !== 'object' || Array.isArray(param)) {
        throw new SpecError(`${paramWhere} must be an object`);
      }
      if (typeof param.name !== 'string' || !NAME_RE.test(param.name)) {
        throw new SpecError(`${paramWhere}.name must match ${NAME_RE} (got ${JSON.stringify(param.name)})`);
      }
      const field = camelCase(param.name);
      if (seenParams.has(field)) {
        throw new SpecError(`${where}: params "${param.name}" collides with another param ("${field}") after camelCase conversion`);
      }
      seenParams.add(field);
      resolveType(param.type, `${paramWhere} (\`${param.name}\`)`);
    });
  });
}

/** SHA-256 of the canonical (minified) spec JSON — embedded in the bindings. */
export function specSha256(spec) {
  return createHash('sha256').update(JSON.stringify(spec), 'utf8').digest('hex');
}

/** Renders a `/** … *\/` block from plain text lines. */
function jsdoc(lines) {
  const body = lines
    .flatMap((line) => String(line).split('\n'))
    .map((line) => (line.length > 0 ? ` * ${line}` : ' *'))
    .map((line) => line.replace(/\*\//g, '*\\/'))
    .join('\n');
  return `/**\n${body}\n */`;
}

function fnSignature(fn) {
  return `${fn.name}(${fn.params.map((p) => p.name).join(', ')})`;
}

/**
 * Builds the complete contents of the generated bindings file.
 * Deterministic: the same spec always produces byte-identical output.
 */
export function generateBindings(spec) {
  validateSpec(spec);
  const sha256 = specSha256(spec);
  const lines = [];

  const push = (...items) => lines.push(...items);

  push(
    jsdoc([
      'AUTO-GENERATED FILE — DO NOT EDIT.',
      '',
      `Source spec  : ${SPEC_REL}`,
      `Spec version : ${spec.specVersion}`,
      `Spec sha256  : ${sha256}`,
      '',
      'Regenerate with: npm run spec:generate',
      'Verify with    : npm run spec:check (runs in CI: .github/workflows/contract-spec.yml)',
      '',
      'Contract arguments are encoded from the pinned spec, so an entry-point',
      'change fails here (or in CI) instead of silently breaking the frontend.',
    ]),
    '',
    "import type { xdr } from '@stellar/stellar-sdk';",
    '',
    '/** The lazily-imported `@stellar/stellar-sdk` module — see `contract.ts`. */',
    "export type StellarSdk = typeof import('@stellar/stellar-sdk');",
    '',
    '/** Contract spec version these bindings were generated from. */',
    `export const SPEC_VERSION = '${spec.specVersion}';`,
    '',
    '/** SHA-256 of the canonical `contracts/hamplard.spec.json`. */',
    `export const SPEC_SHA256 = '${sha256}';`,
    '',
  );

  // Argument interfaces + arg builders -----------------------------------
  for (const fn of spec.functions) {
    const interfaceName = `${pascalCase(fn.name)}Args`;

    push(jsdoc([`Arguments for \`${fnSignature(fn)}\`.`, ...(fn.doc ? ['', fn.doc] : [])]), `export interface ${interfaceName} {`);
    for (const param of fn.params) {
      const type = resolveType(param.type, `functions[\`${fn.name}\`].params[\`${param.name}\`]`);
      const comment = [`\`${param.name}\` (${param.type})`, param.doc ? `— ${param.doc}` : null].filter(Boolean).join(' ');
      push(`  /** ${comment.replace(/\*\//g, '*\\/')} */`);
      push(`  ${camelCase(param.name)}: ${type.ts};`);
    }
    push('}', '');
  }

  for (const fn of spec.functions) {
    const interfaceName = `${pascalCase(fn.name)}Args`;
    const builderName = `build${pascalCase(fn.name)}Args`;

    push(
      jsdoc([`Encodes the ordered \`xdr.ScVal[]\` arguments for \`${fnSignature(fn)}\`.`]),
      `function ${builderName}(sdk: StellarSdk, args: ${interfaceName}): xdr.ScVal[] {`,
    );
    if (fn.params.length === 0) {
      push('  return [];', '}', '');
    } else {
      push('  return [');
      fn.params.forEach((param) => {
        const type = resolveType(param.type, `functions[\`${fn.name}\`].params[\`${param.name}\`]`);
        const expression = type.encode(`args.${camelCase(param.name)}`);
        push(`    ${expression},`);
      });
      push('  ];', '}', '');
    }
  }

  // Method registry --------------------------------------------------------
  push(
    jsdoc(['A single contract entry point with its typed argument encoder.']),
    'export interface HamplardMethod<A> {',
    '  /** Exact on-chain method name (must match the contract spec). */',
    '  readonly name: string;',
    '  /** Spec version the encoder was generated from. */',
    '  readonly specVersion: string;',
    '  /** Spec hash the encoder was generated from. */',
    '  readonly specSha256: string;',
    '  /** Builds the ordered `xdr.ScVal[]` argument list for this entry point. */',
    '  buildArgs(sdk: StellarSdk, args: A): xdr.ScVal[];',
    '}',
    '',
    'function method<A>(name: string, buildArgs: (sdk: StellarSdk, args: A) => xdr.ScVal[]): HamplardMethod<A> {',
    '  return { name, specVersion: SPEC_VERSION, specSha256: SPEC_SHA256, buildArgs };',
    '}',
    '',
    jsdoc([`Every ${spec.contract} entry point used by this frontend, keyed by on-chain method name.`]),
    'export const hamplardContract = {',
  );
  for (const fn of spec.functions) {
    push(`  ${fn.name}: method<${pascalCase(fn.name)}Args>('${fn.name}', build${pascalCase(fn.name)}Args),`);
  }
  push('};', '');

  push(jsdoc(['Union of the on-chain method names exposed by this frontend.']), 'export type HamplardMethodName = keyof typeof hamplardContract;', '');

  // Typed client -----------------------------------------------------------
  push(jsdoc(['Typed client returned by {@link createHamplardClient}.']), 'export interface HamplardClient {');
  for (const fn of spec.functions) {
    const doc = [`\`${fnSignature(fn)}\``, fn.doc ? `— ${fn.doc}` : null].filter(Boolean).join(' ');
    push(`  /** ${doc.replace(/\*\//g, '*\\/')} */`);
    push(`  ${fn.name}(args: ${pascalCase(fn.name)}Args): Promise<string>;`);
  }
  push('}', '');

  push(
    jsdoc([
      'Binds the generated encoders to an invoker, so call sites never touch',
      '`xdr.ScVal` themselves: contract.ts supplies the transport (simulate,',
      'sign, submit) and this client supplies the argument encoding.',
      '',
      'Method keys are the exact on-chain names — what you see here is what',
      'the contract is called with.',
    ]),
    'export function createHamplardClient(',
    '  sdk: StellarSdk,',
    '  invoke: (method: string, args: xdr.ScVal[]) => Promise<string>,',
    '): HamplardClient {',
    '  return {',
  );
  for (const fn of spec.functions) {
    push(`    ${fn.name}: (args) => invoke('${fn.name}', build${pascalCase(fn.name)}Args(sdk, args)),`);
  }
  push('  };', '}', '');

  return `${lines.join('\n')}\n`;
}

/** Reads the spec and renders the bindings — used by the generator and the CI drift check. */
export function renderFromSpec(specFile = SPEC_FILE) {
  const spec = loadSpec(specFile);
  return { spec, output: generateBindings(spec) };
}

function main() {
  const { spec, output } = renderFromSpec();
  mkdirSync(path.dirname(BINDINGS_FILE), { recursive: true });
  writeFileSync(BINDINGS_FILE, output, 'utf8');
  process.stdout.write(
    `Generated ${BINDINGS_REL}\n` +
      `  contract    : ${spec.contract}\n` +
      `  spec version: ${spec.specVersion}\n` +
      `  spec sha256 : ${specSha256(spec)}\n` +
      `  functions   : ${spec.functions.map((fn) => fn.name).join(', ')}\n`,
  );
}

// Only run when executed directly (not when imported by the drift check / tests).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (err) {
    process.stderr.write(`[fail] ${err instanceof SpecError ? 'invalid contract spec' : 'generation failed'}: ${err.message}\n`);
    process.exitCode = 1;
  }
}
