# Contract spec (pinned)

`hamplard.spec.json` is the pinned interface between this frontend and the
Soroban contract in the `hamplard-contract` repo. It is the **only** place
where contract entry points are declared; everything else is derived from it.

```
contracts/hamplard.spec.json
        │  npm run spec:generate   (scripts/generate-contract-bindings.mjs)
        ▼
src/lib/stellar/generated/hamplard-contract.ts     ← committed, never edited
        │  createHamplardClient(sdk, invoke)
        ▼
src/lib/stellar/contract.ts                        ← transport only
```

CI (`.github/workflows/contract-spec.yml`, `npm run spec:check`) fails when:

1. the spec changed but the bindings were not regenerated (version/hash or
   byte comparison), or
2. the spec is missing/invalid, or
3. `xdr.ScVal` is constructed by hand anywhere in `src/` outside
   `src/lib/stellar/generated/` (test files are exempt — they build reference
   values on purpose).

The check is dependency-free: plain Node, no `npm install` required.

## Schema

```jsonc
{
  "contract": "hamplard",          // contract crate / package name
  "specVersion": "1.0.0",          // bump on EVERY interface change
  "source": {                      // how to refresh this file from the wasm
    "repo": "hamplard-contract",
    "wasm": "target/wasm32-unknown-unknown/release/hamplard_contract.wasm",
    "inspect": "stellar contract inspect --wasm <wasm> --output docs"
  },
  "functions": [
    {
      "name": "enroll",            // exact on-chain method name
      "doc": "…",                  // shown on the generated client method
      "auth": "caller",            // informational: who must sign
      "params": [
        { "name": "caller", "type": "address", "doc": "…" },
        { "name": "course_id", "type": "string", "doc": "…" }
      ],
      "returns": "void"            // only "void" is supported today
    }
  ]
}
```

* `name` and `params[].name` must match `^[a-z][a-z0-9_]*$` (Soroban snake_case).
  They become camelCase TypeScript fields (`course_id` → `courseId`); argument
  **order** is preserved exactly as declared, because it is the ABI.
* Supported `type` values: `address`, `string`, `symbol`, `bool`, `u32`, `i32`,
  `u64`, `i64`, `u128`, `i128`, `bytes`, `vec<T>`.
  Unknown types fail generation with an instruction to extend
  `SCALAR_TYPES` — a wrong encoding is never emitted silently.

## Changing a contract signature

```bash
# 1. Edit the spec (refresh from the wasm when the contract repo is handy):
stellar contract inspect --wasm hamplard_contract.wasm --output docs

# 2. Regenerate + verify
npm run spec:generate
npm run spec:check
npm test

# 3. Commit spec and generated bindings together
git add contracts/hamplard.spec.json src/lib/stellar/generated/hamplard-contract.ts
```

If you forget step 2, CI fails with the old and new spec version/hash and the
exact command to run.

## Adding an entry point

Declare it in `functions`, regenerate, then call it through the generated
client:

```ts
import { createHamplardClient } from './generated/hamplard-contract';

const client = createHamplardClient(sdk, (method, args) => invokeContract(caller, method, args));
await client.some_new_method({ /* typed args */ });
```
