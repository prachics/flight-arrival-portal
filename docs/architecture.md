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
