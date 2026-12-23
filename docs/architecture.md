# Architecture

A single-page Angular app on Firebase Hosting, with no server code. Firebase Authentication signs guests in, and the browser posts the flight details directly to the assessment API.

## Overview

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

Signing in decides which screens the browser shows. The API receives no Firebase credential, so it cannot check who is signed in ([security](security.md#authentication-boundary)).

## Sign-in and submission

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
  App->>App: Classify. 2xx true marks submitted, 2xx false puts back the earlier marker
  App-->>Guest: Outcome screen, focus on its heading
```

## Validation

| Field         | Rejected                                                                                     | Warning only                             | Sent as                                                        |
| ------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------- |
| Airline       | Empty, over 100 characters                                                                   | None; any name is accepted               | Trimmed text                                                   |
| Flight number | Empty, over 10 characters, no digit, or characters other than letters, digits, space and `-` | Unusual pattern; code of another airline | Upper case, spaces collapsed, a leading "Flight" label dropped |
| Arrival date  | Not a real date, before yesterday                                                            | Yesterday, over 12 months out            | `YYYY-MM-DD`                                                   |
| Arrival time  | Missing                                                                                      | None                                     | `HH:mm`                                                        |
| Travelers     | Not a whole number of at least 1                                                             | More than 10                             | `numOfGuests`, a number                                        |
| Comments      | Over 1,000 characters                                                                        | None                                     | Trimmed; omitted if blank                                      |

Dates are compared with today in the guest's time zone, because the destination's time zone is unknown; yesterday only warns because the destination may be a day behind. Dates are kept as strings, never `Date` objects, so a time zone cannot shift them. The length limits keep requests a sensible size; they are not confirmed business rules.

## Outcomes

| API answer                                       | Screen                      | Review warns on retry |
| ------------------------------------------------ | --------------------------- | --------------------- |
| 2xx with the JSON body `true`                    | Flight details received     | n/a                   |
| 2xx with the JSON body `false`                   | Not accepted                | No                    |
| 2xx with any other body                          | Not confirmed               | Yes                   |
| 400, 422                                         | Couldn't complete           | Yes                   |
| 401, 403                                         | Service problem             | Yes                   |
| Any other status, network error, 20 s timeout    | Not confirmed               | Yes                   |
| Offline before sending, or no token in the build | Offline, or service problem | No: nothing was sent  |

Only the success answer has been observed live. `false` is the rejection answer as it was described verbally for the assessment; it has only been seen from the mock. A body counts only if it parses as the JSON boolean. Every screen except success keeps the guest's entries, and none says that nothing was saved after a request was sent. If the guest signs out while a request is in flight, the answer is discarded.

## Refresh and navigation

The per-tab marker `fap.submission` (`{ uid, status, at }`, in `sessionStorage`, no flight details) stops a refresh from sending again:

| Event                                        | Marker                                                     |
| -------------------------------------------- | ---------------------------------------------------------- |
| About to send                                | `in-progress`                                              |
| Success                                      | `submitted`                                                |
| Not accepted                                 | Put back as it was: none, or an earlier unresolved attempt |
| Any other answer that may have been recorded | Stays `in-progress`                                        |
| Offline or no token                          | Unchanged                                                  |
| Sign-out, or a different user signs in       | Removed                                                    |

On load, `submitted` shows **Already submitted** and `in-progress` shows **Not confirmed**, never the form. After an attempt that may have been recorded, review warns that sending again may send the details twice. Review has its own history entry (`?step=review`): Back returns to the form with every entry kept, and after a success Back and Forward keep the success screen.

If session storage is blocked or full, sending still works but a reload shows the empty form again, so no screen says a reload is safe. The flight page's code is loaded on demand; if the download fails, the app reloads once, then shows a Reload page button, so it cannot loop.

## Code layout

| Path                                     | Responsibility                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------- |
| `src/app/auth/`                          | `AuthService`, route guards, sign-in page; Firebase behind the `AuthBackend` interface |
| `src/app/flight/flight-page.*`           | Form, review and outcome screens, focus and announcements                              |
| `src/app/flight/flight-rules.ts`         | Validation, warnings and formatting, as pure functions                                 |
| `src/app/flight/airlines.ts`             | The airline list, suggestion search and flight-number code lookup                      |
| `src/app/flight/flight-payload.ts`       | Form values to the contract body                                                       |
| `src/app/flight/flight-submission.ts`    | Sends one request, classifies the answer, keeps the marker                             |
| `src/app/flight/mock-api.interceptor.ts` | Mock answers in development and the sandbox; never forwards a request                  |
| `src/app/page-load.ts`                   | Recovery when the flight page's code fails to download                                 |
| `src/environments/`                      | Per-build settings; production swaps in the gitignored `challenge.local.ts`            |
| `src/testing/`, `e2e/`                   | In-memory auth fake for unit tests; Playwright tests                                   |

## Environments

|             | development      | uat (sandbox)                  | e2e                         | production                               |
| ----------- | ---------------- | ------------------------------ | --------------------------- | ---------------------------------------- |
| Command     | `npm start`      | `npm run build:uat`            | `npm run e2e`               | `npm run build:prod`                     |
| Runs on     | `localhost:4200` | Firebase preview channel `uat` | `localhost:4300` and `4301` | `flight-arrival-portal.web.app`          |
| Sign-in     | Firebase project | Firebase project               | Firebase Auth Emulator      | Firebase project                         |
| Submissions | Mock             | Mock                           | Answered by the tests       | Assessment API                           |
| Token       | Placeholder      | Placeholder                    | Placeholder                 | From the gitignored `challenge.local.ts` |

## Data

| Data                                      | Where                         | Kept until                                                                                         |
| ----------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------- |
| Form entries and the payload under review | Page memory                   | The page reloads or closes, sign-out, or another user signs in                                     |
| Submission marker, no flight details      | `sessionStorage`, this tab    | Sign-out, another user signs in, the tab closes, or a rejection with no earlier unresolved attempt |
| Sign-in session                           | Firebase, in `sessionStorage` | Sign-out or the tab closes                                                                         |
| Submitted flight details                  | Assessment API                | Outside this app's control                                                                         |

There is no database, analytics or tracking, and the app sets no cookies.

## Release and rollback

Production (owner only):

1. Copy `src/environments/challenge.local.example.ts` to `challenge.local.ts` and add the token.
2. `npm run build:prod`, then run the same bundle check as CI: the real endpoint present, no mock or test values.
3. `npx firebase deploy --only hosting`.
4. Delete `challenge.local.ts` and `dist/`, then check the site in a private window.

Roll back from the Firebase console: Hosting, Release history, Rollback. Documentation changes need no deploy.

Sandbox: `npm run build:uat && npx firebase hosting:channel:deploy uat --expires 30d`. The URL stays the same; a preview channel expires at most 30 days after its last deploy.

## Decisions

### ADR-001: Email and password sign-in, one session per tab

- **Decision:** Firebase Authentication with email and password, accounts created in advance, sign-up disabled in the project, and `browserSessionPersistence`.
- **Rationale:** a reliable path for reviewers without email delivery or third-party accounts. The guards wait for `authStateReady()`, so a restored session is never sent to sign-in. Every account error shows the same message, and email enumeration protection is on.
- **Alternatives:** Google sign-in (with sign-up disabled, new Google users cannot get in; enabling it admits any Google account). An email link (link scanners can consume one-time links, and the reviewer addresses cannot receive email). A custom signed link (custom cryptography and a reservation lookup the assessment does not provide).
- **Trade-off:** a new tab asks the guest to sign in again, which reduces the risk on shared devices. There is no self-service password reset: the reviewer accounts are shared and their addresses cannot receive email. The guards are a user-experience control, not API authorization.

### ADR-002: Airline suggestions with Angular Aria

- **Decision:** the combobox and listbox from `@angular/aria` 22.3.4 (which needs `@angular/cdk` 22.3.4; both pinned), positioned with CSS under the input. The Reactive Forms control stays the only source of the value.
- **Rationale:** the first version used `<datalist>`. In acceptance testing, browsers drew the list too narrow, away from the field and too tall, and decided the matching themselves ("AA" listed unrelated airlines). Angular Aria supplies the combobox roles, `aria-activedescendant` and keyboard handling; a hand-built ARIA combobox was ruled out.
- **Alternatives:** keep `<datalist>`; Angular Aria with the CDK overlay (measured +84.5 kB on the initial bundle, over the 500 kB budget); Angular Material autocomplete (its theme would have to be overridden; not measured). The chosen option measured +33.2 kB, and the flight page is loaded on demand.
- **Trade-off:** the list always opens below the input; on a phone it is fitted to the space above the keyboard.
- **Data:** 48 airlines in `airlines.ts`, compiled by hand. Each code was checked in IATA's public [airline code search](https://www.iata.org/en/publications/directories/code-search/) on 2026-12-22, and the list uses the trading names guests see on bookings. Spirit Airlines (NK) is left out because IATA returned no airline for NK. AS, TS and JL are also held by unrelated carriers, so the mismatch warning says "usually". Hawaiian (HA) may change as Alaska and Hawaiian combine. Regional brands that fly under a partner's code are left out. The mismatch warning appears only when both the airline and the code are recognised, and never blocks, because codeshare flights carry a partner's code.

### ADR-003: Direct browser call to the assessment API

- **Decision:** the browser posts the contract body to the API with the `token` and `candidate` headers.
- **Rationale:** the assessment provides Firebase Hosting and no backend, and the API's CORS answers allow the call.
- **Alternative:** a server function behind a Hosting rewrite that holds the token. It needs a paid Firebase plan and a backend.
- **Trade-off:** the token is in the production bundle and visible to anyone using the site ([security](security.md#token-exposure)).

## Production design (not implemented)

```mermaid
flowchart LR
  App["Angular app"] -- "POST + Firebase ID token" --> Fn["Server function<br/>same-origin Hosting rewrite"]
  Fn -- "verify ID token" --> Auth["Firebase Authentication"]
  Fn -- "read credential" --> Secret["Secret Manager"]
  Fn -- "POST with token, reservation, idempotency key" --> API["Downstream API"]
```

The function would verify the guest's ID token, check that the guest may submit for the reservation, validate the body, add an idempotency key and call the API with a credential that never reaches the browser. Reservation-bound invitation links, exchanged for a Firebase custom token, would replace pre-created accounts.
