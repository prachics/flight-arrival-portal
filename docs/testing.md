# Testing

Status on 2026-12-23. Production runs commit `3d33734`. The [rejection fix](#rejection-fix) changes the flight page, so production and the sandbox need a redeploy; the deployed commit is recorded here after that. A check is marked passed only after it has been performed.

## Summary

| Evidence      | Result                                                                                                                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests    | 272 pass (Vitest, 14 files). Firebase and the assessment API are replaced by fakes.                                                                                                             |
| Browser tests | 27 pass (Playwright, Chromium): desktop, phone (Pixel 7) and mock-mode projects, against the Firebase Auth Emulator. Requests outside the app and emulator are blocked.                         |
| CI            | Lint, unit tests, sandbox and production builds, a production bundle scan and the browser tests on every pull request. Green on `main` at `3d33734`; the rejection fix is pending CI on PR #21. |
| Live API      | One submission, HTTP 200 `true` ([details](#live-api)).                                                                                                                                         |
| Manual checks | Sign-in, form, outcomes, airline suggestions and accessibility on desktop Chrome and iPhone Safari ([details](#manual-checks)).                                                                 |
| Production    | Bundle, routes and headers checked after the 2026-12-23 deploy. Sign-in with the delivery accounts: pending.                                                                                    |

## Commands

```bash
npm run lint
npm run test:ci                   # unit and component tests
npx playwright install chromium   # once
npm run e2e                       # browser tests; starts the builds and the Auth Emulator
```

## Automated coverage

| Area                    | What the tests check                                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in and routes      | Guards wait for the sign-in state; redirects both ways; one message for every account error; one request per click; sign-out clears the guest's data and re-protects the form |
| API contract            | Method, URL, the `token` and `candidate` headers and the body; blank comments omitted; `numOfGuests` a number; dates unchanged in UTC−5, UTC and UTC+14                       |
| Validation and warnings | Every rule with its boundaries; warnings never block; the error summary, its links and focus                                                                                  |
| Outcomes                | Every status and body mapping; only 2xx `true` is success; each outcome screen's copy and focus                                                                               |
| Resubmission            | One request in flight; no retries; the refresh marker, including a rejection after an unresolved attempt; Back and Forward never resend; blocked storage                      |
| Airline field           | Matching and ranking; keyboard picking never submits; the mismatch warning and the "Use DL1234" offer                                                                         |
| Builds                  | The mock interceptor fails closed; CI fails if the production bundle contains mock or test code                                                                               |
| Page loading            | A failed download reloads once, then shows the Reload page screen                                                                                                             |

## Manual checks

Performed by Prachi Saibewar on 2026-12-22, on the sandbox in mock mode unless stated: desktop Chrome on macOS, a private window for sign-in, and Safari on a real iPhone.

| Area                 | Checked                                                                                                                                                                                                        | Result        |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Sign-in              | Both delivery accounts; wrong password and unknown email show the same message; refresh; a new browser session; sign-out then Back; user isolation; double click; keyboard focus                               | Pass          |
| Account creation     | Sign-up is off in the Firebase console, and a sign-up request is refused (HTTP 400 `ADMIN_ONLY_OPERATION`)                                                                                                     | Pass          |
| API key restriction  | Sign-in, both accounts and refresh on `localhost:4200` and the sandbox                                                                                                                                         | Pass          |
| Token refresh        | Forced renewal: on localhost both requests returned 200 and the page stayed signed in; on the sandbox both returned 200, but staying on the page was not recorded. The new expiry time was not recorded either | Partly        |
| Flight form          | Errors, warnings, review and Edit details; phone width (430 px) and desktop (1024 px)                                                                                                                          | Pass          |
| Outcomes             | Success, copy summary, already submitted, not confirmed (500, network, malformed, timeout), not accepted, couldn't complete, service problem, offline and recovery, refresh while sending, a second account    | Pass          |
| Outcome copy         | The revised wording on the not confirmed, not accepted and service-problem screens                                                                                                                             | Not rechecked |
| Airline suggestions  | Desktop keyboard and mouse; iPhone Safari with and without VoiceOver; the mismatch warning                                                                                                                     | Pass          |
| Accessibility        | Keyboard only; VoiceOver on iOS and macOS; 320 px and 375 px wide; 200 % zoom                                                                                                                                  | Pass          |
| iPhone date and time | Pickers fill the column; an empty control looks empty                                                                                                                                                          | Pass          |

Not run: a past date and a half-filled date on iPhone, an unlisted airline by hand (unit-tested), a first-time user on a phone, autofill after sign-out, the failed-download recovery by hand (browser-tested), other screen readers and real Android devices.

Colour contrast, calculated from the tokens in `src/styles.css`: body text 13.8:1, headings 9.8:1, hints 7.1:1, white on the primary button 7.3:1, error text 8.2:1, input borders 4.8:1, focus ring 6.7:1. WCAG AA needs 4.5:1 for text and 3:1 for borders and focus indicators.

## Live API

One submission on 2026-12-23 by Prachi Saibewar, from a local production-configured build (`ng serve --configuration production`), not the deployed site, with synthetic flight details. The token was in the gitignored local file and removed afterwards.

| Check                           | Result                                                                                                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| With the token file still empty | "Submissions aren't available right now", and no request was sent                                                 |
| One submission                  | CORS preflight, then one POST with the `token` and `candidate` headers: HTTP 200, `application/json`, body `true` |
| Live submissions in total       | 1                                                                                                                 |

The rejection and error answers were not provoked on purpose, so they are verified only against the mock.

## Production

| Check                                                                               | Result (deploy of `3d33734`, 2026-12-23)                                |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Bundle before deploy: real endpoint present, no mock or test values, no source maps | Pass. Initial bundle about 446.5 kB (116 kB transferred), budget 500 kB |
| `/`, `/sign-in` and `/flight`                                                       | HTTP 200                                                                |
| The served bundle is the scanned build                                              | Pass                                                                    |
| Security headers                                                                    | Pass                                                                    |
| Sign-in with both delivery accounts, refresh and token refresh                      | Pending                                                                 |

## Rejection fix

PR #21 stops a rejection (2xx `false`) from being treated as a possible duplicate. Before it, review after a rejection warned that the earlier attempt "may have been received", and a reload showed "We couldn't confirm". Now a rejection leaves the warning and the marker as they were before that attempt, so an earlier unresolved attempt keeps its warning. Six of the new or changed unit tests failed on the earlier code and pass with the fix; lint, both builds and the bundle scan pass.

Sandbox recheck after the redeploy:

| #   | Check                                                                | Expected                                                | Result  |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------- | ------- |
| R1  | `?mock=reject`, Edit details, review                                 | No duplicate warning                                    | Pending |
| R2  | `?mock=reject`, then reload                                          | The empty form                                          | Pending |
| R3  | `?mock=server`, then `?mock=reject` after "Enter your details again" | The warning stays; a reload shows "We couldn't confirm" | Pending |
| R4  | `?mock=invalid` and `?mock=server`: review, then reload              | Unchanged: the warning, and "We couldn't confirm"       | Pending |
