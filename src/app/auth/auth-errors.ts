export const SIGN_IN_MESSAGES = {
  incorrect: 'Email or password is incorrect. Check them and try again.',
  tooManyAttempts: 'Too many attempts. Please wait a few minutes and try again.',
  offline: "Can't connect right now. Check your internet connection and try again.",
  unknown: 'Something went wrong. Try again in a few minutes.',
} as const;

/** Maps a Firebase Auth error to guest-facing copy. Never reveals whether an account exists. */
export function signInErrorMessage(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-email':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/user-disabled':
      return SIGN_IN_MESSAGES.incorrect;
    case 'auth/too-many-requests':
      return SIGN_IN_MESSAGES.tooManyAttempts;
    case 'auth/network-request-failed':
      return SIGN_IN_MESSAGES.offline;
    default:
      return SIGN_IN_MESSAGES.unknown;
  }
}
