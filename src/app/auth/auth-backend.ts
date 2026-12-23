import { InjectionToken } from '@angular/core';
import { initializeApp } from 'firebase/app';
import {
  browserSessionPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { connectEmulator } from './auth-emulator';
import { firebaseConfig } from './firebase-config';

/** The few Firebase Auth operations the app uses, behind a seam so tests can use a fake. */
export interface AuthBackend {
  authStateReady(): Promise<void>;
  currentUid(): string | null;
  /** The signed-in guest's own email, shown discreetly in the header. */
  currentEmail(): string | null;
  onUidChange(listener: (uid: string | null) => void): void;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

/**
 * Session-scoped sign-in (docs/architecture.md, Decisions): survives a page refresh in the same tab,
 * ends when the tab or window closes. Protects guests on shared devices.
 */
export const authOptions = { persistence: browserSessionPersistence };

function createFirebaseAuthBackend(): AuthBackend {
  const auth = initializeAuth(initializeApp(firebaseConfig), authOptions);
  connectEmulator(auth);
  return {
    authStateReady: () => auth.authStateReady(),
    currentUid: () => auth.currentUser?.uid ?? null,
    currentEmail: () => auth.currentUser?.email ?? null,
    onUidChange: (listener) => {
      onAuthStateChanged(auth, (user) => listener(user?.uid ?? null));
    },
    signIn: async (email, password) => {
      await signInWithEmailAndPassword(auth, email, password);
    },
    signOut: () => signOut(auth),
  };
}

export const AUTH_BACKEND = new InjectionToken<AuthBackend>('AuthBackend', {
  providedIn: 'root',
  factory: createFirebaseAuthBackend,
});
