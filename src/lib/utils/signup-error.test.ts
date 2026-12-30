import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { mapSignupError } from './signup-error';

function makeAxiosError(status?: number, data?: Record<string, unknown>): AxiosError {
  const err = new AxiosError('Request failed');
  if (status !== undefined) {
    err.response = {
      status,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data,
    };
  }
  return err;
}

describe('mapSignupError', () => {
  it('maps HTTP 409 conflict to the email field error', () => {
    const result = mapSignupError(makeAxiosError(409, { message: 'Conflict' }));
    expect(result).toEqual({
      fieldErrors: { email: 'Email already registered.' },
      formError: null,
    });
  });

  it('maps EMAIL_ALREADY_EXISTS code to the email field error', () => {
    const result = mapSignupError(
      makeAxiosError(400, { code: 'EMAIL_ALREADY_EXISTS', message: 'Duplicate' }),
    );
    expect(result).toEqual({
      fieldErrors: { email: 'Email already registered.' },
      formError: null,
    });
  });

  it('shows a generic network error without blaming the email field when no response is received', () => {
    const result = mapSignupError(makeAxiosError());
    expect(result.fieldErrors).toEqual({});
    expect(result.formError).toMatch(/network error/i);
  });

  it('shows a generic form error for unexpected 500 server failures', () => {
    const result = mapSignupError(makeAxiosError(500, {}));
    expect(result.fieldErrors).toEqual({});
    expect(result.formError).toMatch(/unable to create your account/i);
  });

  it('maps structured API field validation errors to matching signup fields', () => {
    const result = mapSignupError(
      makeAxiosError(422, {
        fields: { password: 'Password is too weak.', unknownField: 'ignored' },
      }),
    );
    expect(result).toEqual({
      fieldErrors: { password: 'Password is too weak.' },
      formError: null,
    });
  });
});
