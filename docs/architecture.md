# Architecture

A single-page Angular app on Firebase Hosting. Firebase Authentication signs guests in, and the browser sends the flight details straight to the assessment API. There is no server code. This page describes what is implemented, then the proposed production architecture, then the decision records.

## System overview

```mermaid
flowchart LR
  subgraph Browser["Guest's browser: untrusted"]
    App["Angular app<br/>sign-in page, flight page"]
    Store[("sessionStorage<br/>sign-in session, submission marker")]
  end
  subgraph Firebase["Firebase project"]
    Hosting["Hosting<br/>static files, security headers"]
    Auth["Authentication<br/>email and password, sign-up disabled"]
  end
  API["Assessment API<br/>flightInfoChallenge"]
  Hosting -- "HTML, JavaScript, CSS" --> App
  App -- "sign in, token refresh" --> Auth
  App -- "POST with token and candidate headers" --> API
  App <--> Store
```

The assessment API never sees the Firebase session. Signing in controls which screens the browser shows; it does not authorize the API call.

## Sign-in and submission sequence

```mermaid
sequenceDiagram
  actor Guest
  participant App as Angular app
  participant Auth as Firebase Authentication
  participant API as Assessment API
  Guest->>App: Open /flight
  App->>Auth: Wait for the saved session (authStateReady)
  Auth-->>App: No session
  App-->>Guest: Sign-in page
  Guest->>App: Email and password
  App->>Auth: signInWithEmailAndPassword
  Auth-->>App: Signed in, session kept for this tab
  App-->>Guest: Flight form, its code downloaded on demand
  Guest->>App: Review flight details
  App->>App: Validate, then build the exact payload
  App-->>Guest: Review screen at /flight?step=review
  Guest->>App: Confirm and send
  App->>App: Stop if already sending, offline, no token or another user
  App->>App: Write the marker as in-progress
  App->>API: POST, 20 second timeout, never retried
  API-->>App: HTTP status and body
  App->>App: Classify, and mark submitted only on 2xx true
  App-->>Guest: Outcome screen, focus on its heading
```

**Outcome mapping** ([full table](design/README.md#submission-outcomes)): 2xx `true` is success; 2xx `false` is not accepted; 400 and 422 are "couldn't complete"; 401 and 403 are a service problem; anything else, including timeouts, network errors and unexpected bodies, is "not confirmed". Only success says the details were received, and no screen says nothing was saved after a request was sent.

## Directory responsibilities

| Path                                     | Responsibility                                                                                                                                                                                                                                                             |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/app.*`                          | Shell: header with Sign out (asks first if entries would be lost), "Checking your sign-in…", and the page-load recovery screen                                                                                                                                             |
| `src/app/app.routes.ts`, `app.config.ts` | Routes and guards, the lazy flight page, router error handling, HTTP client with the build's interceptors                                                                                                                                                                  |
| `src/app/auth/`                          | `AuthService` (signals for the user, email and readiness), guards, sign-in page, error copy, clearing the guest's stored data. Firebase sits behind the `AuthBackend` interface. The `*.e2e.ts` files replace the Firebase config and emulator hook in the e2e build only. |
| `src/app/flight/flight-page.*`           | Form, review and outcome screens: focus, announcements, browser history for review, layout that stays still while errors are fixed                                                                                                                                         |
| `src/app/flight/flight-rules.ts`         | Hard validation, soft warnings and display formatting, as pure functions                                                                                                                                                                                                   |
| `src/app/flight/airlines.ts`             | 48 airlines with IATA codes: suggestion search and flight-number prefix lookup                                                                                                                                                                                             |
| `src/app/flight/flight-payload.ts`       | Form values to the contract body                                                                                                                                                                                                                                           |
| `src/app/flight/flight-submission.ts`    | Sends one request, classifies the answer, keeps the refresh marker                                                                                                                                                                                                         |
| `src/app/flight/challenge-contract.ts`   | Endpoint URL and the `candidate` value                                                                                                                                                                                                                                     |
| `src/app/flight/mock-api.interceptor.ts` | Mock answers for development and uat; never forwards a challenge request                                                                                                                                                                                                   |
| `src/app/page-load.ts`                   | Recovery when the flight page's code can't be downloaded                                                                                                                                                                                                                   |
| `src/environments/`                      | Per-build settings. `challenge.ts` is an empty placeholder; the production build swaps in the gitignored `challenge.local.ts`.                                                                                                                                             |
| `src/testing/`, `e2e/`                   | In-memory auth fake for unit tests; Playwright tests and fixtures                                                                                                                                                                                                          |

The flight page is the largest component (about 575 lines). The next refactor would move the airline field (suggestion list, keyboard handling, fitting above the phone keyboard) into its own component. It was not done before release because that code has had the most manual testing on iPhone and with VoiceOver.

## Environments

|             | development        | uat                            | e2e                                            | production                               |
| ----------- | ------------------ | ------------------------------ | ---------------------------------------------- | ---------------------------------------- |
| Built with  | `npm start`        | `npm run build:uat`            | `npm run e2e` (Playwright starts it)           | `npm run build:prod`                     |
| Runs on     | `localhost:4200`   | Firebase preview channel `uat` | `localhost:4300` and `4301`, locally and in CI | `flight-arrival-portal.web.app`          |
| Sign-in     | Firebase project   | Firebase project               | Auth Emulator, `demo-` project                 | Firebase project                         |
| Submissions | Mock, nothing sent | Mock, nothing sent             | Answered by the tests                          | Assessment API                           |
| Token       | Placeholder        | Placeholder                    | Placeholder                                    | From the gitignored `challenge.local.ts` |
| Demo banner | Yes                | Yes                            | No                                             | No                                       |

Port 4301 serves the `e2e-mock` build: the uat settings on the Auth Emulator, so the browser tests can check the mock scenarios too. CI fails if the production bundle contains any mock, demo or e2e value.

## Trust boundaries

- **The browser is untrusted.** All app code, the token and the route guards can be read and changed by anyone using the site. Validation in the browser helps guests; it enforces nothing at the API.
- **Firebase Authentication** checks credentials and keeps the session. Sign-up is disabled at the project level, and the browser API key is restricted to the approved sites (production, the UAT preview and `localhost:4200`) and the two sign-in APIs. A website restriction checks the `Referer` header, so it stops other websites, not a script that sets the header.
- **Firebase Hosting** serves static files with security headers. It runs no code.
- **The assessment API** is outside this app. Observed: its CORS answers allow any origin (`Access-Control-Allow-Origin: *`), and the one live submission, with the `token` and `candidate` headers, returned 200 `true`. Not verified: how it authorizes requests. The supplied contract has no guest or reservation identifier, so nothing in the request links a submission to the signed-in guest; whether the backend associates submissions in another way is not documented.

Details and limits: [security.md](security.md).

## Data lifecycle

| Data                                                                         | Where                           | Kept until                                                               |
| ---------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------ |
| Form entries and the payload under review                                    | Page memory                     | The page reloads or closes, the guest signs out or another user signs in |
| Submission marker `fap.submission`: `{ uid, status, at }`, no flight details | `sessionStorage`, this tab only | Sign-out, another user signing in, or the tab closing                    |
| Sign-in session                                                              | Firebase, in `sessionStorage`   | Sign-out or the tab closing                                              |
| `page-load-reloaded` (one automatic reload)                                  | `sessionStorage`                | The flight page's code loads                                             |
| Submitted flight details                                                     | Assessment API                  | Outside this app's control                                               |
| Guest accounts                                                               | Firebase Authentication         | Removed by the project owner                                             |

There is no database, analytics or tracking, and the app sets no cookies.

## Release and rollback

**Production** (owner only):

1. Copy `src/environments/challenge.local.example.ts` to `challenge.local.ts` and paste in the token.
2. `npm run build:prod`, then check `dist/` with the same search CI runs: the real endpoint present, no mock, demo or test values.
3. `npx firebase deploy --only hosting`.
4. Delete `challenge.local.ts` and `dist/`, then check the live site in a private window.

To roll back, use Firebase console → Hosting → Release history → Rollback. Documentation-only changes need no deploy, because Hosting serves only the built files.

**UAT sandbox** (no token needed):

```bash
npm run build:uat
npx firebase hosting:channel:deploy uat --expires 30d
```

The URL stays the same. A preview channel expires at most 30 days after its last deploy; deploying again, even the same build, sets a new expiry.

## Proposed production architecture (not implemented)

```mermaid
flowchart LR
  App["Angular app"] -- "POST + Firebase ID token" --> Fn["Server function<br/>same-origin Hosting rewrite"]
  Fn -- "verify ID token" --> Auth["Firebase Authentication"]
  Fn -- "read credential" --> Secret["Secret Manager"]
  Fn -- "POST with token, reservation, idempotency key" --> API["Downstream API"]
```

A server function would verify the guest's ID token, check that the guest may submit for the reservation, validate the body, add an idempotency key and call the downstream API with a credential that never reaches the browser. It needs a paid Firebase plan and a backend, which the assessment does not provide. A reservation-bound invitation link (a signed link exchanged for a Firebase custom token) would replace pre-created accounts.

## Decision records

The decision to call the API directly from the browser, and its consequences, is recorded in [security.md](security.md#challenge-token-exposure). The outcome mapping and the refresh and navigation rules are in [design/README.md](design/README.md#submission-outcomes).

### ADR-001: Authentication and session

**Status:** accepted, 2026-12-22.

**Decision:** Firebase Authentication with email and password, using accounts created in advance. Sign-up is disabled in the Firebase project, so the public web config cannot be used to create accounts.

| Option             | Why not chosen                                                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google sign-in     | With sign-up disabled, new Google users could not get in; enabling sign-up would admit anyone with a Google account. Adds popup and redirect edge cases. |
| Email link         | Corporate link scanners can consume one-time links, and the reviewer accounts use addresses that cannot receive email.                                   |
| Custom signed link | Needs custom cryptography and a reservation lookup the assessment does not provide.                                                                      |

**Session persistence:** `browserSessionPersistence`. A sign-in survives a page refresh in the same tab and ends when the tab or window closes. This reduces the risk for guests on shared or public devices. The cost is that a new tab asks the guest to sign in again. It matches the submission state, which is also stored per tab in `sessionStorage`.

**Readiness:** Firebase restores a saved session asynchronously. The route guards wait for `authStateReady()` before deciding, so a signed-in guest is never sent to sign-in by mistake, and the app shows "Checking your sign-in…" meanwhile.

**Sign-out and user change:** sign-out removes every `sessionStorage` key with the `fap.` prefix (the guest's submission state) before signing out of Firebase, then replaces the URL with `/sign-in` so Back does not return to the form. Form values live only in the page's memory and are discarded when it closes. If Firebase reports a different user, the previous guest's keys are removed too.

**Error messages:** wrong email, wrong password, unknown and disabled accounts all show the same message, so the screen does not reveal which accounts exist. Email enumeration protection is also on in the Firebase project.

**Limits:** the guards are user-experience controls. The application code is public, and the assessment API receives no Firebase credential (see [security.md](security.md)). There is no self-service password reset; see [design/README.md](design/README.md#sign-in-decisions).

**Testing seam:** the app talks to Firebase through a small `AuthBackend` interface (`src/app/auth/auth-backend.ts`). Unit tests replace it with an in-memory fake, so they never contact Firebase.

### ADR-002: Airline suggestions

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
- The flight page, including Angular Aria, is loaded on demand (a lazy route, B0), so its code is not in the first download: production initial 438.36 kB (114.61 kB transferred) instead of 499.32 kB; the flight page is a separate 64.43 kB (16.40 kB), as measured for B0. At release the initial bundle is 446.4 kB and the flight page 70.7 kB. The 500 kB budget is unchanged. A failed download is recovered without loops (`page-load.ts`; see docs/design/README.md, Refresh and navigation).
