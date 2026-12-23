/**
 * Generated Soroban client bindings for the Hamplard contract methods used by
 * the frontend. The argument names and order mirror the contract interface.
 * Regenerate from the contract WASM with `stellar contract bindings typescript`.
 */

import type { Contract, xdr } from '@stellar/stellar-sdk';

type StellarSdk = typeof import('@stellar/stellar-sdk');

export interface RegisterCourseArgs {
  instructor: string;
  courseId: string;
  price: bigint;
  token: string;
  platformFeePct: number;
  maxCapacity: number | null;
  contentHash: Uint8Array;
  categories: string[];
}

export interface EnrollArgs {
  student: string;
  courseId: string;
  maxPrice: bigint;
}

export interface HamplardContractBindings {
  enroll(args: EnrollArgs): xdr.InvokeHostFunctionOp;
  registerCourse(args: RegisterCourseArgs): xdr.InvokeHostFunctionOp;
}

export function createHamplardContractBindings(
  sdk: StellarSdk,
  contract: Contract,
): HamplardContractBindings {
  return {
    enroll(args) {
      return contract.call(
        'enroll',
        new sdk.Address(args.student).toScVal(),
        sdk.nativeToScVal(args.courseId, { type: 'string' }),
        sdk.nativeToScVal(args.maxPrice, { type: 'i128' }),
      );
    },
    registerCourse(args) {
      return contract.call(
        'register_course',
        new sdk.Address(args.instructor).toScVal(),
        sdk.nativeToScVal(args.courseId, { type: 'string' }),
        sdk.nativeToScVal(args.price, { type: 'i128' }),
        new sdk.Address(args.token).toScVal(),
        sdk.nativeToScVal(args.platformFeePct, { type: 'u32' }),
        sdk.nativeToScVal(args.maxCapacity, { type: 'u32' }),
        sdk.nativeToScVal(args.contentHash, { type: 'bytes' }),
        sdk.nativeToScVal(args.categories, { type: 'string' }),
      );
    },
  };
}