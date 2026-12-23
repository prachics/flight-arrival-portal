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

Sign-in decides which screens the browser shows; it does not authorize the API call ([security](security.md)). The flight page loads on demand. Sending, classifying the answer and the refresh marker live in `flight-submission.ts`, separate from the page component.

Validation blocks missing, malformed or over-long values and dates before yesterday; unusual values only warn. The date and time are sent as the input strings (`YYYY-MM-DD`, `HH:mm`), never `Date` objects, so the time zone cannot shift them.

## Submission

```mermaid
sequenceDiagram
  actor Guest
  participant App as Angular app
  participant Auth as Firebase Authentication
  participant API as Assessment API
  Guest->>App: Email and password
  App->>Auth: signInWithEmailAndPassword
  Auth-->>App: Session for this tab
  Guest->>App: Flight details, then review
  App->>App: Validate and build the payload
  Guest->>App: Confirm and send
  App->>App: Mark the attempt in-progress
  App->>API: POST, 20 second timeout, no retry
  API-->>App: Status and body
  App-->>Guest: Outcome screen
```

## API outcomes

| API answer                                       | Screen                      |
| ------------------------------------------------ | --------------------------- |
| 2xx with the JSON body `true`                    | Flight details received     |
| 2xx with the JSON body `false`                   | Not accepted                |
| 2xx with any other body                          | Not confirmed               |
| 400, 422                                         | Couldn't complete           |
| 401, 403                                         | Service problem             |
| Any other status, network error, 20 s timeout    | Not confirmed               |
| Offline before sending, or no token in the build | Offline, or service problem |

Only the success answer has been observed live. `false` means rejected as described verbally for the assessment, and has only been exercised against the mock. A body counts only if it parses as a JSON boolean. Every screen except success keeps the guest's entries, and none claims that nothing was saved after a request was sent.

## Refresh and data

Before sending, the app writes a per-tab marker, `fap.submission` (user ID, status and time, no flight details), to `sessionStorage`. Success sets it to `submitted`, a rejection restores the previous value, and any other answer leaves it `in-progress`, because the request may have been recorded. On reload these show Already submitted or Not confirmed instead of the form, and review warns before a possible duplicate send.

Review has its own history entry, so Back keeps every entry and never resends. Blocked storage loses the refresh protection, not the ability to send. A failed page download reloads once, then offers a Reload page button.

Form entries stay in page memory. The marker is cleared on sign-out, a change of user or closing the tab; the Firebase session ends on sign-out or closing the tab. There is no database, analytics, tracking or cookies.

## Environments

|             | development      | uat (sandbox)                  | e2e                         | production                               |
| ----------- | ---------------- | ------------------------------ | --------------------------- | ---------------------------------------- |
| Command     | `npm start`      | `npm run build:uat`            | `npm run e2e`               | `npm run build:prod`                     |
| Runs on     | `localhost:4200` | Firebase preview channel `uat` | `localhost:4300` and `4301` | `flight-arrival-portal.web.app`          |
| Sign-in     | Firebase project | Firebase project               | Firebase Auth Emulator      | Firebase project                         |
| Submissions | Mock             | Mock                           | Answered by the tests       | Assessment API                           |
| Token       | Placeholder      | Placeholder                    | Placeholder                 | From the gitignored `challenge.local.ts` |

## Release and rollback

The owner deploys production from a local build. The token file exists only during the build, and the bundle is checked as in CI (`.github/workflows/ci.yml`) before deploying:

```bash
cp src/environments/challenge.local.example.ts src/environments/challenge.local.ts   # then add the token
npm run build:prod
npx firebase deploy --only hosting
rm src/environments/challenge.local.ts && rm -rf dist
```

Roll back in the Firebase console under Hosting, Release history. The sandbox is deployed with `npm run build:uat && npx firebase hosting:channel:deploy uat --expires 30d` and expires 30 days after its last deploy.

## Decisions

**Authentication.** Pre-created Firebase email-and-password accounts, with sign-up disabled, give reviewers a reliable path without email delivery or third-party accounts. `browserSessionPersistence` ends the session when the tab closes. Guards wait for `authStateReady()`, and every account error shows the same message. Google sign-in would admit any Google account, and link scanners can consume email links. There is no self-service password reset.

**Airline suggestions.** The airline field uses the `@angular/aria` combobox, because `<datalist>` rendered and matched inconsistently across browsers. Any airline name is accepted. The 48 airlines in `airlines.ts` were compiled by hand, and each code was checked in IATA's public [airline code search](https://www.iata.org/en/publications/directories/code-search/) on 2026-12-22. A warning appears when the airline and the flight number's code are both recognised and disagree. It never blocks, because codeshare flights carry a partner's code.

**API integration.** The browser posts the contract body directly with the `token` and `candidate` headers, because the assessment provides Hosting and no backend, and the API's CORS answers allow it. One request is sent at a time, with no automatic retry. As a result the token is in the production bundle ([security](security.md)).

## Production improvements

Submissions would go through a server function behind a same-origin Hosting rewrite that verifies the guest's Firebase ID token and reservation, validates the body, adds an idempotency key and keeps the API credential in Secret Manager. Reservation-bound invitation links, exchanged for Firebase custom tokens, would replace pre-created accounts.
