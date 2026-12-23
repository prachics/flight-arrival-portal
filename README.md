# Flight Arrival Details

[![CI](https://github.com/prachics/flight-arrival-portal/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/prachics/flight-arrival-portal/actions/workflows/ci.yml)

Vacation guests sign in and share the flight they arrive on. The app guides them through the details that are most often entered wrong, shows exactly what will be sent, and gives an honest result with a clear next step.

Built with Angular and Firebase by Prachi Saibewar as a coding assessment for Monster Reservations Group.

**Live app:** https://flight-arrival-portal.web.app · **Sandbox (nothing is sent):** https://flight-arrival-portal--uat-wagiswjx.web.app

**Stack:** Angular 22 (standalone components, signals, typed Reactive Forms, Angular Aria) · TypeScript (strict) · Firebase Authentication and Hosting · Vitest · Playwright · GitHub Actions

## The problem

Arrival details go wrong in predictable ways: the departure date instead of the arrival date after an overnight flight, the first leg of a connection instead of the last, a flight number that belongs to a different airline, a time in the wrong time zone. Each mistake has to be noticed and followed up before the guest lands. A guest who is told their details were received when they were not is worse off than one who is told to check.

This app helps guests catch those mistakes where they type, and only says the details were received when the API confirms it.

## Reviewer quick start

1. Open the [live app](https://flight-arrival-portal.web.app) and sign in with an account from the delivery email.
2. Enter a flight and select **Review flight details**. To see a warning, try American Airlines with flight DL1234.
3. Check the summary, use **Change** to correct a row, then select **Confirm and send**.

The live app sends a real submission to the assessment API. After a success, reloading or reopening the flight page in that tab shows **Already submitted**: a best-effort marker kept for that browser tab guards against an accidental second send there. Signing out clears it. **For repeated submissions and the failure screens, use the sandbox.**

## Sandbox: failure screens without sending anything

The sandbox is the UAT build on a Firebase preview channel. It uses the same accounts, shows a "Demo mode" banner and answers every submission with an in-browser mock, so nothing reaches the assessment API.

Sign in first, then add `?mock=<name>` to the flight page address, for example `https://flight-arrival-portal--uat-wagiswjx.web.app/flight?mock=reject`. Signing in drops query parameters; after that, the parameter stays through review. To try another scenario after a result, sign out and sign in again.

| `?mock=`    | Mock answer                                 | Screen                                              |
| ----------- | ------------------------------------------- | --------------------------------------------------- |
| _(none)_    | 200 `true`                                  | Flight details received                             |
| `reject`    | 200 `false`                                 | Your details were not accepted                      |
| `invalid`   | 400                                         | We couldn't complete your submission                |
| `refused`   | 401                                         | There's a problem with our service                  |
| `server`    | 500                                         | We couldn't confirm that your details were received |
| `network`   | No connection                               | We couldn't confirm that your details were received |
| `timeout`   | No answer; the app stops waiting after 20 s | We couldn't confirm that your details were received |
| `malformed` | 200 with an HTML body                       | We couldn't confirm that your details were received |

To see the offline screen, turn off the network (or choose Offline in the browser's developer tools) before **Confirm and send**.

The sandbox is a preview channel, which expires at most 30 days after its last deploy. If the link has expired, `npm start` runs the same mock mode locally.

## Screenshots

| Sign in                                                                                              | Flight details                                                                             |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| <img src="docs/screenshots/sign-in.png" alt="Sign-in page" width="400">                              | <img src="docs/screenshots/flight-form.png" alt="Flight details form" width="400">         |
| **Review**                                                                                           | **Result on a phone**                                                                      |
| <img src="docs/screenshots/review.png" alt="Review page with a Change link on each row" width="400"> | <img src="docs/screenshots/success-phone.png" alt="Success screen on a phone" width="180"> |

## Key capabilities

- **Guidance where mistakes happen.** Hints for the last flight of a connection, the arrival date after an overnight flight and local arrival time. Dates before yesterday are refused. Soft warnings for yesterday, a date more than a year away, a large group and an unusual flight number ask the guest to check, without blocking.
- **Airline suggestions and flight-number checks.** 48 airlines with their IATA codes. A warning when the flight number's code belongs to another airline, and **Use DL1234** when a listed airline is typed with only the number. Any airline name is still accepted.
- **Review before sending.** Exactly what will be sent, with the weekday and local time spelled out, and a Change link on every row.
- **Honest outcomes.** Only HTTP 2xx with the body `true` counts as received. A rejection, an error, a timeout and being offline each get their own screen, keep every entry and say what to do next.
- **Guards against accidental resubmission in the same tab.** One request at a time, no automatic retries, and browser Back and Forward never send again. A best-effort marker in the tab's session storage shows the earlier result after a refresh; other tabs and devices are not covered (see [limitations](#trade-offs-and-known-limitations)).
- **Accessible design, checked on phone and desktop.** Designed to WCAG 2.2 AA (not a formal audit): error summary with links, focus on each new heading, screen-reader announcements. Checked with keyboard only, VoiceOver on iOS and macOS, at 320 px and 375 px wide and at 200 % zoom. Other screen readers and real Android devices were not tested.
- **Little kept in the browser.** Accounts are created in advance with sign-up disabled, and the session ends with the tab. Flight entries are held in page memory only, so a reload or a closed tab clears them; session storage holds the sign-in session and a submission marker without flight details. What the API keeps once details are sent is outside this app's control.

## How it works

A single-page Angular app on Firebase Hosting, with no server code. Firebase Authentication signs guests in, and the route guards wait for a saved session before deciding which page to show. The browser posts the contract body straight to the assessment API with the `token` and `candidate` headers. One small service sends the request, stops waiting after 20 seconds, never retries and classifies the answer. The development, UAT, browser-test and production builds differ only in configuration, and only production can reach the assessment API.

Diagrams, environments, trust boundaries and the data lifecycle: [docs/architecture.md](docs/architecture.md).

## Run locally

Needs Node 22.22.3 or later (`.nvmrc` pins 22.23.2) and npm 10. Signing in uses the real Firebase project, so you need one of its accounts; the reviewer accounts work on `localhost:4200`.

```bash
npm ci
npm start                         # http://localhost:4200, mock mode: nothing is sent
npm run lint
npm run test:ci                   # unit and component tests
npx playwright install chromium   # once, for the browser tests
npm run e2e                       # browser tests, using the Firebase Auth Emulator
```

`npm start` uses the same mock scenarios as the sandbox. A production build needs the challenge token and is made only by the owner; see [Release and rollback](docs/architecture.md#release-and-rollback).

## Testing

265 unit and component tests and 27 browser tests (desktop, phone and mock mode) run in CI on every pull request, together with lint, both builds and a scan that fails if the production bundle contains mock or test code. One live submission on 2026-12-23, from a local production-configured build rather than the deployed site, returned HTTP 200 with `true`. Manual checks on desktop Chrome and iPhone Safari, including VoiceOver, are recorded with their dates in [docs/testing.md](docs/testing.md), along with what was not run.

## Trade-offs and known limitations

- **The token is visible in the browser.** The assessment provides Firebase Hosting and no backend, so the browser calls the API directly, and the token is in the JavaScript bundle and the request headers. It is kept out of Git, which prevents accidental disclosure but not inspection.
- **Sign-in protects the screens, not the API.** Requests carry the `token` and `candidate` headers and no Firebase credential, so the API cannot check who is signed in. The API's CORS answers allowed the cross-origin call; how it authorizes requests is not documented and was not tested.
- **The supplied contract has no guest or reservation identifier.** The app sends exactly the contract and adds nothing, so nothing in the request links it to the signed-in guest or a booking. Whether the backend associates submissions in another way is not documented.
- **Duplicate protection is best effort and per tab.** The marker in `sessionStorage` stops a refresh or browser Back from sending again in that tab, provided the browser allows session storage. A new tab, another device, or signing out and in again can send the same details; real deduplication needs a server.
- **Outcomes are conservative.** The success answer was verified live; the rejection answer (`false`) was not provoked. Any unclear answer asks the guest to check with their vacation representative before trying again.
- **Accounts are created in advance, with no password reset.** A guest who forgets their password contacts their representative.
- **The session ends when the tab closes.** This reduces the risk on shared devices; a new tab asks the guest to sign in again.
- **The Content Security Policy covers framing only.** The reasons are in [docs/security.md](docs/security.md#security-headers-and-content-security-policy).

## Future enhancements

- Send submissions through a server function that verifies the guest's ID token, keeps the credential in Secret Manager and adds the reservation and an idempotency key.
- Replace pre-created accounts with reservation-bound invitation links.
- Allow correcting a submission, or several flights for one party, once the business rules are known.
- Show a configurable representative contact wherever the guest is told to get in touch.
- Add a full Content Security Policy with hashes.
- Move the airline field into its own component, the next refactor of the flight page.

## Documentation

- [Architecture](docs/architecture.md): overview, diagrams, environments, data lifecycle, release steps and decision records
- [Security](docs/security.md): token exposure, headers, duplicate submissions and dependency audit
- [Testing](docs/testing.md): final verification summary, then the detailed records
- [Design](docs/design/README.md): principles, outcome mapping, navigation rules and the copy deck

## AI assistance

Developed with an AI coding assistant for planning, code generation and review. I reviewed, tested and committed every change.
