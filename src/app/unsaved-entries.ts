import { Injectable, signal } from '@angular/core';

/**
 * Whether the flight page holds entries that signing out would clear. The page sets it; the header
 * asks before signing out while it is true. Here, not in the page, so the header never loads the
 * page's code.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedEntries {
  readonly present = signal(false);
}
