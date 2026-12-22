import { Auth, connectAuthEmulator } from 'firebase/auth';

/** E2E build only: sign in against the local Firebase Auth Emulator, never the real project. */
export function connectEmulator(auth: Auth): void {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
