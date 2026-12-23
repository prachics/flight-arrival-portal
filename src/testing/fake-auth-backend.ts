import { AuthBackend } from '../app/auth/auth-backend';

/** In-memory stand-in for Firebase Auth. Tests decide when auth becomes ready and what sign-in returns. */
export class FakeAuthBackend implements AuthBackend {
  uid: string | null = null;
  /** Set by signIn, or by a test before becomeReady. */
  email: string | null = null;
  signInError: unknown = null;
  readonly signInCalls: [string, string][] = [];
  signOutCalls = 0;

  private listener: (uid: string | null) => void = () => undefined;
  private markReady: () => void = () => undefined;
  private readonly readyPromise = new Promise<void>((resolve) => (this.markReady = resolve));

  /** Simulates Firebase finishing session restore. */
  becomeReady(uid: string | null): void {
    this.uid = uid;
    this.markReady();
  }

  /** Simulates Firebase reporting a user change. */
  emit(uid: string | null): void {
    this.uid = uid;
    this.listener(uid);
  }

  authStateReady(): Promise<void> {
    return this.readyPromise;
  }
  currentUid(): string | null {
    return this.uid;
  }
  currentEmail(): string | null {
    return this.uid ? this.email : null;
  }
  onUidChange(listener: (uid: string | null) => void): void {
    this.listener = listener;
  }
  async signIn(email: string, password: string): Promise<void> {
    this.signInCalls.push([email, password]);
    if (this.signInError) throw this.signInError;
    this.email = email;
    this.emit('uid-1');
  }
  async signOut(): Promise<void> {
    this.signOutCalls++;
    this.emit(null);
  }
}
