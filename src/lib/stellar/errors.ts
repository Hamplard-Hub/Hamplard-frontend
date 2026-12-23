/**
 * lib/stellar/errors.ts
 * Maps the Hamplard Soroban contract's numbered errors to user-facing,
 * translated messages.
 *
 * The contract reports failures as `Error(Contract, #<code>)` in simulation
 * and transaction results. Codes are part of the contract's public interface
 * and never change once assigned, so we key on the number.
 * Source of truth: `enum Error` in Hamplard-Hub/Hamplard--contracts
 * (contracts/hamplard/src/lib.rs).
 */

import { defaultLocale, locales, type Locale } from '@/i18n/config';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import sw from '@/messages/sw.json';
import ha from '@/messages/ha.json';
import yo from '@/messages/yo.json';

/** Every contract error code, mapped to its variant name (= message key). */
export const CONTRACT_ERROR_NAMES: Readonly<Record<number, string>> = {
  1: 'AlreadyInitialized',
  2: 'Unauthorized',
  3: 'AdminExpired',
  4: 'InvalidAdminConfig',
  5: 'InvalidFeeConfig',
  6: 'InvalidTreasury',
  7: 'CourseNotFound',
  8: 'InstructorFrozen',
  9: 'InstructorState',
  10: 'ArchivedCourseImmutable',
  11: 'InvalidCourseInput',
  12: 'InvalidPrice',
  13: 'CourseAlreadyRegistered',
  14: 'CourseIdInCooldown',
  15: 'InstructorCourseLimitReached',
  16: 'GovernanceWindowNotElapsed',
  17: 'CourseNotPending',
  18: 'HighValueApprovalConflict',
  19: 'CounterUnderflow',
  20: 'CourseNotActive',
  21: 'CourseNotPaused',
  22: 'InvalidCourseTransfer',
  23: 'CourseMustBePausedToArchive',
  24: 'TooManyRefundStudents',
  25: 'ArithmeticOverflow',
  26: 'InvalidPrerequisite',
  27: 'EmptyBatch',
  28: 'BatchTooLarge',
  29: 'DuplicateCourseInBatch',
  30: 'PlatformPaused',
  31: 'StudentBlocked',
  32: 'EntryRestricted',
  33: 'InstructorReferenceInvalid',
  34: 'CourseNotAvailable',
  35: 'AlreadyEnrolled',
  36: 'CircuitBreakerTripped',
  37: 'TransferAmountMismatch',
  38: 'EnrollmentNotFound',
  39: 'EnrollmentStateError',
  40: 'InvalidWithdrawal',
  41: 'InvalidCertificateInput',
  42: 'CertificateAlreadyIssued',
  43: 'MaxCertificatesReached',
  44: 'CertificateError',
  45: 'RefundError',
  46: 'ApproverState',
  47: 'ArbitrationError',
  48: 'WaitlistError',
  49: 'UpgradeError',
  50: 'InconsistentState',
  51: 'InvalidMaxCoursesLimit',
  52: 'InvalidCapBelowActiveEnrollments',
  53: 'InvalidRefundWindow',
  54: 'InvalidTokenDecimals',
  55: 'InvalidModeratorAddress',
  56: 'TreasuryUpdateNotFound',
  57: 'CoInstructorLimitExceeded',
  58: 'CoInstructorShareTooLarge',
  59: 'CoInstructorSharesExceedTotal',
  60: 'InvalidCoInstructorAddress',
  61: 'DuplicateCoInstructor',
  62: 'CoInstructorInvitationNotFound',
  63: 'InsufficientBalance',
  64: 'EnrollmentExpiryError',
  65: 'InvalidRefundDeadline',
  66: 'RefundRequestAlreadyExists',
  67: 'RefundWindowClosed',
  68: 'RefundWindowExpired',
  69: 'RefundRequestNotFound',
  70: 'RefundRequestNotPending',
  71: 'RefundDeadlineNotElapsed',
  72: 'RefundAmountExceedsPaid',
  73: 'InvalidRefundReserve',
  74: 'NoPlatformFeesToSweep',
  75: 'InsufficientRefundReserve',
  76: 'InvalidModerationReason',
  77: 'TokenNotApproved',
  78: 'TreasuryUpdatePending',
};

type Messages = Record<string, string>;

const CONTRACT_ERROR_MESSAGES: Record<Locale, Messages | undefined> = {
  en: (en as { contractErrors?: Messages }).contractErrors,
  fr: (fr as { contractErrors?: Messages }).contractErrors,
  sw: (sw as { contractErrors?: Messages }).contractErrors,
  ha: (ha as { contractErrors?: Messages }).contractErrors,
  yo: (yo as { contractErrors?: Messages }).contractErrors,
};

const LOCALE_KEY = 'hamplard-locale';

/** Error thrown by contract calls when the contract returned a known error code. */
export class ContractError extends Error {
  readonly code: number;
  readonly errorName: string | null;

  constructor(code: number, raw?: string) {
    const name = CONTRACT_ERROR_NAMES[code] ?? null;
    super(raw ?? `Error(Contract, #${code})${name ? ` ${name}` : ''}`);
    this.name = 'ContractError';
    this.code = code;
    this.errorName = name;
  }
}

// Matches "Error(Contract, #35)" as printed by Soroban host errors and
// diagnostic events. Tolerates extra whitespace.
const CONTRACT_ERROR_RE = /Error\(\s*Contract\s*,\s*#(\d+)\s*\)/;

/**
 * Extract the contract error code from anything a contract call can throw:
 * a ContractError, an Error whose message contains `Error(Contract, #N)`,
 * a raw string, or an object carrying the text in `error` / `message`.
 * Returns null when no contract error code is present.
 */
export function parseContractErrorCode(err: unknown): number | null {
  if (err instanceof ContractError) return err.code;

  let text: string | undefined;
  if (typeof err === 'string') {
    text = err;
  } else if (err && typeof err === 'object') {
    const e = err as { message?: unknown; error?: unknown };
    if (typeof e.message === 'string') text = e.message;
    else if (typeof e.error === 'string') text = e.error;
  }
  if (!text) return null;

  const match = CONTRACT_ERROR_RE.exec(text);
  if (!match) return null;
  const code = Number(match[1]);
  return Number.isSafeInteger(code) ? code : null;
}

function resolveLocale(locale?: string): Locale {
  if (locale && (locales as readonly string[]).includes(locale)) return locale as Locale;
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(LOCALE_KEY);
      if (stored && (locales as readonly string[]).includes(stored)) return stored as Locale;
    } catch {}
  }
  return defaultLocale;
}

function lookup(locale: Locale, key: string): string | undefined {
  return CONTRACT_ERROR_MESSAGES[locale]?.[key] ?? CONTRACT_ERROR_MESSAGES[defaultLocale]?.[key];
}

/**
 * Translated, user-facing message for a contract error code.
 * Falls back to English when the locale has no translation, and to a generic
 * message (with the code) for codes this build doesn't know yet.
 */
export function contractErrorMessage(code: number, locale?: string): string {
  const l = resolveLocale(locale);
  const name = CONTRACT_ERROR_NAMES[code];
  const known = name ? lookup(l, name) : undefined;
  if (known) return known;
  return (lookup(l, 'unknownCode') ?? '').replace('{code}', String(code));
}

/**
 * User-facing message for any error thrown by a contract call. Contract
 * errors get their specific translated message; anything else gets
 * `fallback` when given, or a generic translated message.
 */
export function getContractErrorMessage(
  err: unknown,
  options: { locale?: string; fallback?: string } = {},
): string {
  const code = parseContractErrorCode(err);
  if (code !== null) return contractErrorMessage(code, options.locale);
  return options.fallback ?? lookup(resolveLocale(options.locale), 'unknown') ?? '';
}
