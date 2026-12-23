import { Injectable, inject, signal } from '@angular/core';
import { AUTH_BACKEND } from './auth-backend';
import { clearUserData } from './user-data';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly backend = inject(AUTH_BACKEND);
  private readonly uidState = signal<string | null>(null);
  private readonly readyState = signal(false);
  private readonly emailState = signal<string | null>(null);

  /** The signed-in user's id, or null. */
  readonly uid = this.uidState.asReadonly();
  /** The signed-in guest's email, or null. */
  readonly email = this.emailState.asReadonly();
  /** False until Firebase has restored (or ruled out) a saved session. */
  readonly ready = this.readyState.asReadonly();

  private readonly readyPromise = this.backend.authStateReady().then(() => {
    this.uidState.set(this.backend.currentUid());
    this.emailState.set(this.backend.currentEmail());
    this.readyState.set(true);
  });

  constructor() {
    this.backend.onUidChange((uid) => {
      const previous = this.uidState();
      // A different user (or nobody) must never see the previous guest's data.
      if (previous !== null && previous !== uid) clearUserData();
      this.uidState.set(uid);
      this.emailState.set(this.backend.currentEmail());
    });
  }

  /** Resolves once the auth state is known. Guards await this before deciding. */
  whenReady(): Promise<void> {
    return this.readyPromise;
  }

  signIn(email: string, password: string): Promise<void> {
    return this.backend.signIn(email, password);
  }

  async signOut(): Promise<void> {
    clearUserData();
    await this.backend.signOut();
  }
}
