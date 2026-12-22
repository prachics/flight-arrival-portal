import { SIGN_IN_MESSAGES, signInErrorMessage } from './auth-errors';

describe('signInErrorMessage', () => {
  it.each([
    'auth/invalid-credential',
    'auth/invalid-email',
    'auth/user-not-found',
    'auth/wrong-password',
    'auth/user-disabled',
  ])('%s gives the same generic message (no account enumeration)', (code) => {
    expect(signInErrorMessage({ code })).toBe(SIGN_IN_MESSAGES.incorrect);
  });

  it('too-many-requests has its own message', () => {
    expect(signInErrorMessage({ code: 'auth/too-many-requests' })).toBe(
      SIGN_IN_MESSAGES.tooManyAttempts,
    );
  });

  it('network failure says to check the connection', () => {
    expect(signInErrorMessage({ code: 'auth/network-request-failed' })).toBe(
      SIGN_IN_MESSAGES.offline,
    );
  });

  it.each([{ code: 'auth/internal-error' }, new Error('boom'), null, undefined, 'text'])(
    'anything else gives the fallback (%s)',
    (error) => {
      expect(signInErrorMessage(error)).toBe(SIGN_IN_MESSAGES.unknown);
    },
  );
});
