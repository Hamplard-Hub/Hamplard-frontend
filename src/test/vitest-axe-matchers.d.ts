import 'vitest';

/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any */

/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any */

/**
 * Type augmentation for the vitest-axe matcher registered at runtime by
 * src/test/setup.ts. vitest-axe only augments the legacy `Vi` global
 * namespace, so the matcher is declared on Vitest's Assertion interface here
 * (the same pattern @testing-library/jest-dom uses).
 */
interface VitestAxeMatchers {
  toHaveNoViolations(): void;
}

declare module 'vitest' {
  interface Assertion<T = any> extends VitestAxeMatchers {}
  interface AsymmetricMatchersContaining extends VitestAxeMatchers {}
}
