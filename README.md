# Flight Arrival Details

A web app where vacation guests sign in and share the flight they arrive on: airline, flight number, arrival date and time, number of travelers and optional comments. They review the details, send them, and get a clear result with a next step.

Built with Angular and Firebase by Prachi Saibewar as a coding assessment for Monster Reservations Group. It is not an official Monster service.

## Live demo

**https://flight-arrival-portal.web.app**. The sign-in details are in the delivery email.

1. Sign in.
2. Enter a flight, then select **Review flight details**.
3. Check the summary (use **Change** to correct a row), then select **Confirm and send**.

The live site sends real submissions to the assessment API. To try the failure screens without sending anything, run it locally (below) and add `?mock=reject` to the flight page address after signing in.

| Sign in                                       | Flight details                                           | Review                                      | Result (phone)                                                   |
| --------------------------------------------- | -------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------- |
| ![Sign-in page](docs/screenshots/sign-in.png) | ![Flight details form](docs/screenshots/flight-form.png) | ![Review page](docs/screenshots/review.png) | ![Success screen on a phone](docs/screenshots/success-phone.png) |

## How it works

- **Sign-in:** Firebase Authentication with email and password. Accounts are created in advance, sign-up is disabled, and the flight page is open only to signed-in users.
- **Form:** typed Reactive Forms with validation, airline suggestions, and warnings for details that are often wrong (a flight number that doesn't match the airline, a large group). Nothing is stored except a per-tab marker of the result.
- **Submission:** one `POST` to the assessment API with the `token` and `candidate` headers and the exact contract body. Only HTTP 2xx with the body `true` counts as success. Rejections, errors, timeouts and being offline each get their own screen.

Decisions: [architecture.md](docs/architecture.md) · Security: [security.md](docs/security.md) · Design and copy: [design/README.md](docs/design/README.md) · Tests: [testing.md](docs/testing.md)

## Security

- **The challenge token is not secret in the deployed app.** The browser calls the API directly, because the assessment provides no backend. So the token is in the JavaScript bundle and the request headers. It is kept out of Git.
- Firebase Authentication protects the app's screens, not the API. A production version would send submissions through a server function that checks the sign-in and holds the token in a secret manager.
- The Firebase web `apiKey` in the source is public by design, and it is restricted to this site's domains.

## Run locally

Needs Node 22.22.3 or later (`.nvmrc`).

```bash
npm ci
npm start           # http://localhost:4200, mock mode: nothing is sent
npm run test:ci     # unit tests
npm run e2e         # browser tests (run `npx playwright install chromium` once first)
```

Sign-in uses the real Firebase project, so you need an account from the project owner. In mock mode, `?mock=<name>` picks the answer: `reject`, `invalid`, `refused`, `server`, `network`, `timeout` or `malformed`.

**Production build:** copy `src/environments/challenge.local.example.ts` to `challenge.local.ts` (gitignored), add the token, then run `npm run build:prod`.

## Testing

265 unit tests and 27 browser tests (desktop, phone and mock mode, against the Firebase Auth Emulator). CI runs them on every pull request, along with lint and both builds, and checks that the production bundle contains no mock or test code. One live submission on 2026-12-23 returned HTTP 200 with `true`.

## AI assistance

Developed with an AI coding assistant for planning, code generation and review. I reviewed, tested and committed every change.
