# Flight Arrival Details

Guests traveling to a vacation destination need to tell their travel provider which flight they arrive on, so arrival plans can be made. Collected by phone or free-text email, these details are easy to get wrong: an overnight flight lands the day after it leaves, flight numbers get mistyped, and the guest is rarely told clearly whether the information arrived.

Flight Arrival Details is a web application that collects this information in one guided step. A guest signs in with the account they were given, enters their airline, flight number, arrival date and time, number of people and any comments, reviews what will be sent, and gets an unambiguous result: received, not accepted, or not confirmed with a clear next step.

It is an Angular single-page application on Firebase Hosting, using Firebase Authentication for sign-in. It sends the flight details to the assessment API exactly as the contract specifies.

Built by Prachi Saibewar as a coding assessment for Monster Reservations Group. It is not an official Monster service and uses sample data only.

## Live demo

**https://flight-arrival-portal.web.app**

Reviewer credentials are in the delivery email. They are never stored in this repository.

## Reviewer instructions

1. Open the link and sign in with the email and password from the delivery email.
2. Enter a flight: airline, flight number, arrival date and time, number of travelers and optional comments. The form explains anything it can't accept, and warns about details that look unusual (a date in the past, a number-only flight number, a large group) without blocking them.
3. Select **Review flight details**, check the summary, and use **Change** on any row to correct it.
4. Select **Confirm and send**. The result screen says whether the details were received, not accepted or not confirmed, and what to do next.

**The live site sends real submissions to the assessment API.** To try the failure screens without sending anything, run the app locally in mock mode ([below](#trying-the-outcomes-in-mock-mode)), or use the demo-mode preview link if the delivery email includes one.

## Key features

- **Real sign-in:** Firebase Authentication with accounts created in advance. Sign-up is disabled, the flight page is protected, and a sign-in lasts until the tab closes.
- **Guided entry:** airline suggestions with codes and common spellings, hints at the point of need (the last flight of a connection, the landing date after an overnight flight, local time), and a − / + travelers stepper.
- **Error prevention:** validation that blocks only what can't be sent; soft warnings for details that are possible but often wrong, such as a flight number that doesn't match the airline. A listed airline is sent by its listed name.
- **Review before sending:** one row per field with exactly what will be sent and a Change button for each. Browser Back and Forward move between the form and review.
- **Honest outcomes:** success only when the API confirms it. Rejections, errors, timeouts and being offline each get their own screen; entries are kept for editing, and an uncertain result warns that trying again may send the details twice.
- **Accessible and mobile-first:** labelled fields with linked hints, an error summary that takes focus, announced results, 44 px targets, and layouts tested on phone and desktop widths and at 200 % zoom.

## Screenshots

| Sign in                                       | Flight details                                           | Review                                      | Result (phone)                                                   |
| --------------------------------------------- | -------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------- |
| ![Sign-in page](docs/screenshots/sign-in.png) | ![Flight details form](docs/screenshots/flight-form.png) | ![Review page](docs/screenshots/review.png) | ![Success screen on a phone](docs/screenshots/success-phone.png) |

## Architecture

```mermaid
flowchart LR
  G[Guest's browser<br/>Angular app] -- sign in --> A[Firebase Authentication]
  H[Firebase Hosting] -- serves the app --> G
  G -- "POST flight details<br/>headers: token, candidate" --> API[Assessment API]
```

- **Angular 22**, standalone components, signals and typed Reactive Forms, with no server of its own. The flight page is loaded on demand, keeping the first download at 446 kB (116 kB compressed) under a 500 kB budget.
- **Sign-in** goes through a small `AuthBackend` interface over the Firebase modular SDK, so tests use an in-memory fake ([ADR-001](docs/architecture.md)).
- **Submission** (`flight-submission.ts`) builds the exact contract body, sends one request at a time with no automatic retries, and maps every response to an outcome. Only HTTP 2xx with the body `true` counts as success.
- **Build configurations** keep the token and the real endpoint out of everything but the production build ([below](#build-configurations)).

Decisions: [docs/architecture.md](docs/architecture.md). Security notes: [docs/security.md](docs/security.md). Design, copy and behaviour rules: [docs/design/README.md](docs/design/README.md).

## Testing

- **265 unit and component tests** (Vitest): validation, the payload, response mapping, every outcome screen, navigation and sign-in. Firebase and the API are replaced by fakes.
- **27 browser tests** (Playwright, desktop and phone) against the Firebase Auth Emulator: the full guest flow, the exact request sent, failure screens, Back and Forward, layout stability, and the demo-mode `?mock=` scenarios. Nothing leaves the machine.
- **CI** runs lint, both test suites and the builds on every pull request, and checks that the production bundle contains the real endpoint and no mock, demo or test code.
- **Live check:** one submission to the assessment API on 2026-12-23 returned HTTP 200 with the body `true`, the response the app treats as success.
- **Manual acceptance** on the preview site: sign-in, the form, every outcome, keyboard and screen reader, narrow widths and zoom. Results: [docs/testing.md](docs/testing.md).

## Engineering trade-offs

- **The browser calls the API directly.** The assessment provides no backend, and the API allows cross-origin calls. As a result the token is readable in the deployed app, and the API doesn't check the Firebase sign-in. A production version would put a server function in between ([security.md](docs/security.md)).
- **Accounts are created in advance.** Email and password with sign-up disabled is the most reliable path for reviewers. A real guest product would sign people in with a link tied to their reservation.
- **Entries live only in the page.** Nothing is stored in the browser except a per-tab marker of the result, so a refresh shows the earlier result instead of an empty form. Closing the tab discards entries.
- **Duplicates are reduced, not prevented.** One request at a time and clear warnings, but only the API could deduplicate, and it offers no idempotency key.
- **Unverified responses stay cautious.** A real success was observed. Rejections and error codes were never sent on purpose, so anything other than 2xx `true` is shown as not accepted, failed or not confirmed, never as success.
- **No invented business rules.** Past dates before yesterday are refused (the guest hasn't landed yet). Large groups and unusual flight numbers only warn, and there is no maximum number of travelers.

## Run locally

Needs Node 22.22.3 or later (exact version in `.nvmrc`) and npm 10.

```bash
nvm use        # optional: selects the Node version from .nvmrc
npm ci
npm start      # http://localhost:4200
```

### Local sign-in

Sign-in uses the project's live Firebase Authentication service, including when the app runs locally. There is no offline or bypass login. Self-registration is disabled, so you need an account created by the project owner. Reviewer credentials are shared privately and are never stored in this repository. A sign-in lasts until the browser tab is closed ([ADR-001](docs/architecture.md)).

## Scripts

| Command              | Purpose                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm start`          | Development server, `development` configuration                                                      |
| `npm run start:uat`  | Development server, `uat` configuration                                                              |
| `npm test`           | Unit tests (Vitest), watch mode                                                                      |
| `npm run test:ci`    | Unit tests, single run as in CI                                                                      |
| `npm run lint`       | ESLint, including Angular template accessibility rules                                               |
| `npm run e2e`        | Browser tests (Playwright, Firebase Auth Emulator); run `npx playwright install chromium` once first |
| `npm run build:uat`  | Optimized build for preview deployments                                                              |
| `npm run build:prod` | Production build; needs the local token file below                                                   |

## Build configurations

| Configuration | Used for            | Submissions (by design)                                        | Token                                 |
| ------------- | ------------------- | -------------------------------------------------------------- | ------------------------------------- |
| `development` | local development   | mocked, with a visible demo banner                             | not needed                            |
| `uat`         | preview deployments | mocked, with a visible demo banner                             | not needed                            |
| `production`  | the live site only  | sent to the assessment API                                     | `src/environments/challenge.local.ts` |
| `e2e`         | browser tests only  | answered by the tests; sign-in against the local Auth Emulator | placeholder                           |
| `e2e-mock`    | browser tests only  | the uat mock; sign-in against the local Auth Emulator          | not needed                            |

## Trying the outcomes in mock mode

In the development and uat builds, add `?mock=<name>` to the flight page URL after signing in (for example `/flight?mock=reject`) to choose the mock answer: `success` (the default), `reject`, `invalid` (400), `refused` (401), `server` (500), `network`, `timeout` (no answer; the 20-second timeout applies) or `malformed`. For offline, use the browser's developer tools (Network → Offline). Nothing is sent anywhere.

**Sign in first, then open the scenario URL.** If you open `/flight?mock=reject` while signed out, the sign-in redirect drops the parameter (the guard sends you to `/sign-in`, and signing in returns you to plain `/flight`), so the default success scenario applies. The parameter stays in place across reloads and every screen of the flow.

## Challenge token

The token is excluded from version control. The production build replaces `src/environments/challenge.ts`, an empty placeholder, with the gitignored `src/environments/challenge.local.ts`:

```bash
cp src/environments/challenge.local.example.ts src/environments/challenge.local.ts
# add the token to challenge.local.ts
npm run build:prod
```

Without that file the production build fails on purpose.

**Building is not submitting.** Building or serving the production configuration does not contact the assessment API. The application sends a request only when a signed-in user selects Confirm and send in a production build. Automated tests and CI never call the API.

**The token is not secret in the deployed application.** The browser calls the assessment API directly, so the token is part of the production JavaScript bundle and every request, where any user of the site can read it. Firebase Authentication controls access to the application's screens, not to the API. See [docs/security.md](docs/security.md) for the reasoning and the production alternative.

## Continuous integration

Each pull request and each push to `main` runs lint, unit tests, the `uat` build, a production build with the empty example token and the browser tests ([`ci.yml`](.github/workflows/ci.yml)). CI has read-only repository access, uses no secrets and does not deploy.

Dependency versions are locked in `package-lock.json`. Audit results are in [docs/security.md](docs/security.md).

`npm run e2e` starts three local servers: the Auth Emulator, the `e2e` build on port 4300, and the `e2e-mock` build (the uat mock on the emulator) on port 4301.

## AI assistance

Developed with an AI coding assistant for planning, code generation and review. I reviewed, tested and committed every change.
