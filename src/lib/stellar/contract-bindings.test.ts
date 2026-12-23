/**
 * Guards for the generated contract bindings
 * (src/lib/stellar/generated/hamplard-contract.ts).
 *
 * 1. The bindings must stay pinned to contracts/hamplard.spec.json — if the
 *    spec changes without `npm run spec:generate`, this fails (as does CI:
 *    .github/workflows/contract-spec.yml).
 * 2. The encoded xdr.ScVal arguments must stay byte-identical to the
 *    hand-built ones they replaced, so a generator change can never silently
 *    alter what is sent on-chain.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';

import { describe, expect, it } from 'vitest';
import * as sdk from '@stellar/stellar-sdk';
import { Address, StrKey, nativeToScVal } from '@stellar/stellar-sdk';
import type { xdr } from '@stellar/stellar-sdk';

import {
  SPEC_SHA256,
  SPEC_VERSION,
  createHamplardClient,
  hamplardContract,
} from './generated/hamplard-contract';
import type { HamplardMethodName } from './generated/hamplard-contract';
import { SPEC_FILE, loadSpec, specSha256 } from '../../../scripts/generate-contract-bindings.mjs';

const CALLER = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 1));
const TOKEN = StrKey.encodeContract(Buffer.alloc(32, 2));
const COURSE_ID = 'COURSE_TAILORING_0001';
const PRICE = 25_000_000n; // 2.5 USDC (7 decimals)

const xdrs = (args: xdr.ScVal[]) => args.map((arg) => arg.toXDR('base64'));

describe('generated bindings stay pinned to the spec', () => {
  it('embeds the spec version and hash of the committed spec file', () => {
    const spec = JSON.parse(readFileSync(SPEC_FILE, 'utf8'));

    expect(SPEC_VERSION).toBe(spec.specVersion);
    expect(SPEC_SHA256).toBe(specSha256(spec));
    // Independent re-hash: catches a spec edit that skipped regeneration.
    expect(SPEC_SHA256).toBe(createHash('sha256').update(JSON.stringify(spec), 'utf8').digest('hex'));
  });

  it('exposes every spec entry point under its exact on-chain name', () => {
    const spec = loadSpec() as { specVersion: string; functions: Array<{ name: string }> };

    for (const fn of spec.functions) {
      const method = hamplardContract[fn.name as HamplardMethodName];
      expect(method).toBeDefined();
      expect(method.name).toBe(fn.name);
      expect(method.specVersion).toBe(SPEC_VERSION);
    }
  });
});

describe('enroll(caller, course_id)', () => {
  const args = { caller: CALLER, courseId: COURSE_ID };
  // Exactly what contract.ts used to build by hand before the bindings.
  const handBuilt = [
    new Address(CALLER).toScVal(),
    nativeToScVal(COURSE_ID, { type: 'string' }),
  ];

  it('encodes byte-identically to the hand-built ScVal arguments', () => {
    expect(xdrs(hamplardContract.enroll.buildArgs(sdk, args))).toEqual(xdrs(handBuilt));
  });

  it('invokes the on-chain method with those encoded args', async () => {
    const calls: Array<{ method: string; args: xdr.ScVal[] }> = [];
    const client = createHamplardClient(sdk, (method, callArgs) => {
      calls.push({ method, args: callArgs });
      return Promise.resolve('test-hash');
    });

    await expect(client.enroll(args)).resolves.toBe('test-hash');
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe('enroll');
    expect(xdrs(calls[0].args)).toEqual(xdrs(handBuilt));
  });
});

describe('register_course(caller, course_id, price, token, platform_fee_pct)', () => {
  const args = {
    caller: CALLER,
    courseId: COURSE_ID,
    price: PRICE,
    token: TOKEN,
    platformFeePct: 10,
  };
  // Exactly what contract.ts used to build by hand before the bindings.
  const handBuilt = [
    new Address(CALLER).toScVal(),
    nativeToScVal(COURSE_ID, { type: 'string' }),
    nativeToScVal(PRICE, { type: 'i128' }),
    new Address(TOKEN).toScVal(),
    nativeToScVal(10, { type: 'u32' }),
  ];

  it('encodes byte-identically to the hand-built ScVal arguments', () => {
    expect(xdrs(hamplardContract.register_course.buildArgs(sdk, args))).toEqual(xdrs(handBuilt));
  });

  it('invokes the on-chain method with those args, in spec order', async () => {
    const calls: Array<{ method: string; args: xdr.ScVal[] }> = [];
    const client = createHamplardClient(sdk, (method, callArgs) => {
      calls.push({ method, args: callArgs });
      return Promise.resolve('test-hash');
    });

    await client.register_course(args);

    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe('register_course');
    expect(calls[0].args).toHaveLength(5);
    expect(xdrs(calls[0].args)).toEqual(xdrs(handBuilt));
  });
});
