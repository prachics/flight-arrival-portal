# Flight Arrival Details

Guests traveling to a vacation destination need to tell their travel provider which flight they arrive on, so arrival plans can be made. Collected by phone or free-text email, these details are easy to get wrong: an overnight flight lands the day after it leaves, flight numbers get mistyped, and the guest is rarely told clearly whether the information arrived.

Flight Arrival Details is a web application that collects this information in one guided step. A guest signs in with the account they were given, enters their airline, flight number, arrival date and time, number of people and any comments, reviews what will be sent, and gets an unambiguous result: received, not accepted, or not confirmed with a clear next step.

It is an Angular single-page application on Firebase Hosting, using Firebase Authentication for sign-in. It sends the flight details to the assessment API exactly as the contract specifies.

Built by Prachi Saibewar as a coding assessment for Monster Reservations Group. It is not an official Monster service and uses sample data only.

## Status

In development.

- **Done:** project setup, build configurations, continuous integration, [UX design](docs/design/README.md), sign-in and the protected route, the flight details form, and submission with honest outcome screens (tested against a mock API), airline suggestions with a check that the flight number matches the airline, and a keyboard, screen reader and zoom accessibility pass.
- **Next:** end-to-end tests and security hardening, one approved live submission, final documentation and release.

The live URL and reviewer instructions will be added at release.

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

## AI assistance

Developed with an AI coding assistant for planning, code generation and review. I reviewed, tested and committed every change.
