# Architecture decisions

## ADR-001: Authentication and session

**Status:** accepted, 2026-12-22.

**Decision:** Firebase Authentication with email and password, using accounts created in advance. Sign-up is disabled in the Firebase project, so the public web config cannot be used to create accounts.

| Option             | Why not chosen                                                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google sign-in     | With sign-up disabled, new Google users could not get in; enabling sign-up would admit anyone with a Google account. Adds popup and redirect edge cases. |
| Email link         | Corporate link scanners can consume one-time links, and the reviewer accounts use addresses that cannot receive email.                                   |
| Custom signed link | Needs custom cryptography and a reservation lookup the assessment does not provide.                                                                      |

**Session persistence:** `browserSessionPersistence`. A sign-in survives a page refresh in the same tab and ends when the tab or window closes. This protects guests on shared or public devices. The cost is that a new tab asks the guest to sign in again. It matches the submission state, which is also stored per tab in `sessionStorage`.

**Readiness:** Firebase restores a saved session asynchronously. The route guards wait for `authStateReady()` before deciding, so a signed-in guest is never sent to sign-in by mistake, and the app shows "Checking your sign-in…" meanwhile.

**Sign-out and user change:** sign-out removes every `sessionStorage` key with the `fap.` prefix (the guest's submission state) before signing out of Firebase, then replaces the URL with `/sign-in` so Back does not return to the form. Form values live only in the page's memory and are discarded when it closes. If Firebase reports a different user, the previous guest's keys are removed too.

**Error messages:** wrong email, wrong password, unknown and disabled accounts all show the same message, so the screen does not reveal which accounts exist. Email enumeration protection is also on in the Firebase project.

**Limits:** the guards are user-experience controls. The application code is public, and the assessment API does not check the Firebase session (see [security.md](security.md)). There is no self-service password reset; see [design/README.md](design/README.md#sign-in-decisions).

**Testing seam:** the app talks to Firebase through a small `AuthBackend` interface (`src/app/auth/auth-backend.ts`). Unit tests replace it with an in-memory fake, so they never contact Firebase.

## ADR-002: Airline suggestions

**Status:** accepted, 2026-12-22.

**Decision:** the Airline field uses the combobox and listbox from `@angular/aria` 22.3.4, which needs `@angular/cdk` 22.3.4. Both are pinned to exact versions. The list is positioned with CSS directly under the input, not with the CDK overlay.

**Why:** the first version used the browser's `<datalist>`. In user acceptance testing it worked, but browsers drew the list too narrow, away from the field and too tall, and "AA" listed unrelated airlines because the browser decides how to match. Angular Aria is Angular's own accessible, unstyled component set (stable since Angular 22): it supplies the combobox roles, `aria-activedescendant`, keyboard handling and option selection, and our CSS supplies the look. A hand-built ARIA combobox was ruled out.

| Option                            | Why not chosen                                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep `<datalist>`                 | Placement, width, height and matching are decided by each browser and cannot be styled                                                                |
| Angular Aria with the CDK overlay | Measured +84.5 kB (+18.6 kB compressed) on the initial bundle, over the 500 kB budget; the overlay was about 49 kB of that, only to position the list |
| Angular Material autocomplete     | Brings Material's theme and styles, which would have to be overridden to match the design; not measured                                               |
| **Angular Aria, CSS positioning** | Chosen: measured +33.2 kB (+7.4 kB compressed), within the budget                                                                                     |

**Reactive Forms stays the only source of the value.** The Aria combobox writes the input's value itself, so the input does not also use `formControlName`. The form control's value is passed in, and typing or picking updates the control (`onAirlineInput`, `commitAirline` in `flight-page.ts`). Validation, warnings, the payload and Edit details all read the form control, as before.

**Trade-offs:**

- The list always opens below the input; it does not flip above it. On a phone its height is fitted to the space above the keyboard (`visualViewport`), at least 3 rows, and the page scrolls to show it.
- The list opens once the guest types; an empty field shows no list.
- The flight page, including Angular Aria, is loaded on demand (a lazy route, B0), so its code is not in the first download: production initial 438.36 kB (114.61 kB transferred) instead of 499.32 kB; the flight page is a separate 64.43 kB (16.40 kB). The 500 kB budget is unchanged. A failed download is recovered without loops (`page-load.ts`; see docs/design/README.md, Refresh and navigation).
