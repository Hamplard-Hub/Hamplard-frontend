/**
 * lib/stellar/contract.ts
 * Soroban contract calls for Hamplard.
 * Students call enroll() to pay and get access.
 * Instructors call register_course() when submitting for review.
 *
 * Argument encoding comes from the generated bindings
 * (src/lib/stellar/generated/hamplard-contract.ts), which are produced from
 * the pinned spec at contracts/hamplard.spec.json. Never build xdr.ScVal
 * arguments by hand here — add the entry point to the spec and run
 * `npm run spec:generate`. CI fails if the spec and bindings drift apart.
 *
 * Note: Stellar SDK imports are deferred to reduce initial bundle size.
 */

import { signTx } from './freighter';
import { createHamplardContractBindings } from './hamplard.generated';
import { ContractError, parseContractErrorCode } from './errors';
import { createHamplardClient } from './generated/hamplard-contract';
import type { SorobanRpc, xdr } from '@stellar/stellar-sdk';

const RPC_URL     = process.env.NEXT_PUBLIC_STELLAR_RPC_URL!;
const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID!;
const NETWORK     = process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? 'testnet';

// Lazy-load Stellar SDK to reduce bundle size
let _stellarSdk: typeof import('@stellar/stellar-sdk') | null = null;
const getStellarSdk = async () => {
  if (!_stellarSdk) {
    _stellarSdk = await import('@stellar/stellar-sdk');
  }
  return _stellarSdk;
};

const getPassphrase = async () => {
  const sdk = await getStellarSdk();
  return NETWORK === 'mainnet' ? sdk.Networks.PUBLIC : sdk.Networks.TESTNET;
};

let _rpc: SorobanRpc.Server | null = null;
const getRpc = async () => {
  if (!_rpc) {
    const sdk = await getStellarSdk();
    _rpc = new sdk.SorobanRpc.Server(RPC_URL, {
      allowHttp: RPC_URL.startsWith('http://localhost') || process.env.NODE_ENV !== 'production',
    });
  }
  return _rpc;
};

async function invokeContract(caller: string, operation: xdr.InvokeHostFunctionOp): Promise<string> {
  const sdk = await getStellarSdk();
  const rpc = await getRpc();
  const passphrase = await getPassphrase();
  
  const contract = new sdk.Contract(CONTRACT_ID);
  const account  = await rpc.getAccount(caller);

  const tx = new sdk.TransactionBuilder(account, { fee: sdk.BASE_FEE, networkPassphrase: passphrase })
    .addOperation(operation)
    .setTimeout(30)
    .build();

  const sim = await rpc.simulateTransaction(tx);
  if (sdk.SorobanRpc.Api.isSimulationError(sim)) throw toContractError(`Simulation: ${sim.error}`);

  const assembled = sdk.SorobanRpc.assembleTransaction(tx, sim).build();
  const signed    = await signTx(assembled.toXDR(), passphrase);

  const { Transaction } = sdk;
  const resp = await rpc.sendTransaction(new Transaction(signed, passphrase));
  if (resp.status === 'ERROR') throw new Error('Submission failed');

  return waitForTx(resp.hash);
}

/**
 * Wrap a failure message in a ContractError when it carries a contract
 * error code (`Error(Contract, #N)`), so callers can show a specific message.
 */
function toContractError(message: string): Error {
  const code = parseContractErrorCode(message);
  return code === null ? new Error(message) : new ContractError(code, message);
}

/**
 * Binds the generated, spec-pinned encoders to this module's transport
 * (simulate → sign → submit). Call sites get typed methods and never build
 * xdr.ScVal themselves — argument encoding lives in
 * src/lib/stellar/generated/hamplard-contract.ts (contracts/hamplard.spec.json).
 */
async function contractClient(callerAddress: string) {
  const sdk = await getStellarSdk();
  return createHamplardClient(sdk, (method, args) => invokeContract(callerAddress, method, args));
}

async function waitForTx(hash: string): Promise<string> {
  const sdk = await getStellarSdk();
  const rpc = await getRpc();
  
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const r = await rpc.getTransaction(hash);
    if (r.status === sdk.SorobanRpc.Api.GetTransactionStatus.SUCCESS) return hash;
    if (r.status === sdk.SorobanRpc.Api.GetTransactionStatus.FAILED)
      throw new Error(`Transaction failed: ${hash}`);
  }
  throw new Error('Transaction not confirmed');
}

/**
 * Student enrolls in a course and pays the fee.
 * Payment is split automatically: platform fee to treasury, remainder to instructor.
 */
export async function enrollInCourse(params: {
  callerAddress: string;
  courseId: string;
  maxPrice: bigint;
}): Promise<string> {
  const sdk = await getStellarSdk();
  const contract = new sdk.Contract(CONTRACT_ID);
  const bindings = createHamplardContractBindings(sdk, contract);
  return invokeContract(params.callerAddress, bindings.enroll({
    student: params.callerAddress,
    courseId: params.courseId,
    maxPrice: params.maxPrice,
  }));
}

/**
 * Instructor registers a course on-chain (called before submitting for admin review).
 */
export async function registerCourseOnChain(params: {
  callerAddress: string;
  courseId: string;
  price: bigint;
  tokenAddress: string;
  contentHash: Uint8Array;
  categories: string[];
  maxCapacity?: number | null;
  platformFeePct?: number;
}): Promise<string> {
  const sdk = await getStellarSdk();
  const contract = new sdk.Contract(CONTRACT_ID);
  const bindings = createHamplardContractBindings(sdk, contract);
  return invokeContract(params.callerAddress, bindings.registerCourse({
    instructor: params.callerAddress,
    courseId: params.courseId,
    price: params.price,
    token: params.tokenAddress,
    platformFeePct: params.platformFeePct ?? 0,
    maxCapacity: params.maxCapacity ?? null,
    contentHash: params.contentHash,
    categories: params.categories,
  }));
}
