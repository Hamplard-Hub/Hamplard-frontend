// env.js
// Validates required public environment variables at build/start time.
//
// Loaded from next.config.js so a misconfigured deployment fails during
// `next build` instead of when a user first tries to pay.
//
// - Production (`NODE_ENV=production`): any invalid, missing or placeholder
//   value throws and fails the build.
// - Other environments: problems are printed as warnings so local
//   development still works without a deployed contract.
// - Set `SKIP_ENV_VALIDATION=true` to bypass (e.g. lint-only CI jobs).

const { z } = require('zod');

/** Soroban contract addresses: "C" followed by 55 base32 characters. */
const CONTRACT_ADDRESS = /^C[A-Z2-7]{55}$/;

/** Placeholder values shipped in .env.example that must never reach production. */
const isPlaceholder = (value) => /^CX+$/i.test(value);

const contractAddress = (name) =>
  z
    .string({ error: `${name} is required` })
    .trim()
    .min(1, `${name} is required`)
    .refine((v) => !isPlaceholder(v), {
      message: `${name} is still set to the placeholder from .env.example — set the real deployed value`,
      abort: true,
    })
    .refine((v) => CONTRACT_ADDRESS.test(v), {
      message: `${name} must be a Soroban contract address (C followed by 55 base32 characters)`,
    });

const publicEnvSchema = z.object({
  NEXT_PUBLIC_CONTRACT_ID: contractAddress('NEXT_PUBLIC_CONTRACT_ID'),
  NEXT_PUBLIC_STELLAR_NETWORK: z
    .enum(['testnet', 'mainnet'], {
      error: 'NEXT_PUBLIC_STELLAR_NETWORK must be "testnet" or "mainnet"',
    })
    .default('testnet'),
  NEXT_PUBLIC_STELLAR_RPC_URL: z.url({
    error: 'NEXT_PUBLIC_STELLAR_RPC_URL must be a valid URL',
  }),
});

function validatePublicEnv(env = process.env) {
  if (env.SKIP_ENV_VALIDATION === 'true') return;

  const result = publicEnvSchema.safeParse({
    NEXT_PUBLIC_CONTRACT_ID: env.NEXT_PUBLIC_CONTRACT_ID,
    NEXT_PUBLIC_STELLAR_NETWORK: env.NEXT_PUBLIC_STELLAR_NETWORK,
    NEXT_PUBLIC_STELLAR_RPC_URL: env.NEXT_PUBLIC_STELLAR_RPC_URL,
  });

  if (result.success) return result.data;

  const details = result.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');
  const message = `Invalid public environment variables:\n${details}\nSee .env.example for the expected values.`;

  if (env.NODE_ENV === 'production') {
    throw new Error(message);
  }

  console.warn(`\n⚠️  ${message}\n`);
}

module.exports = { publicEnvSchema, validatePublicEnv };
