import { afterEach, describe, expect, it } from 'vitest';
import {
  CONTRACT_ERROR_NAMES,
  ContractError,
  contractErrorMessage,
  getContractErrorMessage,
  parseContractErrorCode,
} from '@/lib/stellar/errors';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';

describe('parseContractErrorCode', () => {
  it('reads the code from a Soroban simulation error message', () => {
    const err = new Error(
      'Simulation: HostError: Error(Contract, #35)\n\nEvent log (newest first):\n   0: [Diagnostic Event] ...',
    );
    expect(parseContractErrorCode(err)).toBe(35);
  });

  it('accepts raw strings and extra whitespace', () => {
    expect(parseContractErrorCode('Error( Contract ,  #7 )')).toBe(7);
  });

  it('reads the code from an object with an `error` string', () => {
    expect(parseContractErrorCode({ error: 'HostError: Error(Contract, #36)' })).toBe(36);
  });

  it('returns the code carried by a ContractError', () => {
    expect(parseContractErrorCode(new ContractError(63))).toBe(63);
  });

  it('returns null when there is no contract error code', () => {
    expect(parseContractErrorCode(new Error('Transaction not confirmed'))).toBeNull();
    expect(parseContractErrorCode('Error(WasmVm, InvalidAction)')).toBeNull();
    expect(parseContractErrorCode(undefined)).toBeNull();
    expect(parseContractErrorCode(null)).toBeNull();
    expect(parseContractErrorCode(42)).toBeNull();
  });
});

describe('contract error map', () => {
  it('covers every contract error code from 1 to 78', () => {
    const codes = Object.keys(CONTRACT_ERROR_NAMES).map(Number).sort((a, b) => a - b);
    expect(codes).toEqual(Array.from({ length: 78 }, (_, i) => i + 1));
  });

  it('has an English and French message for every code', () => {
    for (const name of Object.values(CONTRACT_ERROR_NAMES)) {
      expect(en.contractErrors).toHaveProperty(name);
      expect(fr.contractErrors).toHaveProperty(name);
    }
  });

  it('keeps the codes named in the contract', () => {
    expect(CONTRACT_ERROR_NAMES[7]).toBe('CourseNotFound');
    expect(CONTRACT_ERROR_NAMES[35]).toBe('AlreadyEnrolled');
    expect(CONTRACT_ERROR_NAMES[36]).toBe('CircuitBreakerTripped');
  });
});

describe('getContractErrorMessage', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('shows specific messages for enroll failures', () => {
    expect(getContractErrorMessage(new Error('Simulation: HostError: Error(Contract, #35)'))).toBe(
      en.contractErrors.AlreadyEnrolled,
    );
    expect(getContractErrorMessage(new Error('Simulation: HostError: Error(Contract, #7)'))).toBe(
      en.contractErrors.CourseNotFound,
    );
    expect(getContractErrorMessage(new Error('Simulation: HostError: Error(Contract, #36)'))).toBe(
      en.contractErrors.CircuitBreakerTripped,
    );
  });

  it('translates to the requested locale', () => {
    expect(getContractErrorMessage(new ContractError(35), { locale: 'fr' })).toBe(
      fr.contractErrors.AlreadyEnrolled,
    );
  });

  it('uses the locale chosen in the language switcher', () => {
    window.localStorage.setItem('hamplard-locale', 'fr');
    expect(contractErrorMessage(35)).toBe(fr.contractErrors.AlreadyEnrolled);
  });

  it('falls back to English when a locale has no translation', () => {
    expect(contractErrorMessage(35, 'yo')).toBe(en.contractErrors.AlreadyEnrolled);
  });

  it('mentions the code for codes this build does not know', () => {
    expect(contractErrorMessage(999)).toContain('#999');
  });

  it('uses the fallback for errors that are not contract errors', () => {
    expect(getContractErrorMessage(new Error('Network down'), { fallback: 'Network down' })).toBe(
      'Network down',
    );
    expect(getContractErrorMessage(new Error('Network down'))).toBe(en.contractErrors.unknown);
  });
});
