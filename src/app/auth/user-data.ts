/** Every sessionStorage key that belongs to the signed-in guest starts with this prefix. */
export const USER_DATA_PREFIX = 'fap.';

/** Removes the guest's stored data (for example the submission state). Called on sign-out and user change. */
export function clearUserData(storage: Storage = sessionStorage): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(USER_DATA_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => storage.removeItem(key));
  } catch {
    // Storage blocked by the browser: nothing could have been saved, and sign-out must still work.
  }
}
