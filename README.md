# Flight Arrival Details

[![CI](https://github.com/prachics/flight-arrival-portal/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/prachics/flight-arrival-portal/actions/workflows/ci.yml)

Vacation guests sign in and submit the flight they arrive on. The app catches the common mistakes before anything is sent, shows exactly what will be submitted, and only reports success when the API confirms it.

Built with Angular and Firebase by Prachi Saibewar as a coding assessment for Monster Reservations Group. It is not an official Monster service.

- **Live app:** https://flight-arrival-portal.web.app
- **Sandbox (nothing is sent):** https://flight-arrival-portal--uat-wagiswjx.web.app
- **Stack:** Angular 22, TypeScript, Firebase Authentication and Hosting, Vitest, Playwright, GitHub Actions

## Screenshots

| Sign in                                                                                              | Flight details                                                                             |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| <img src="docs/screenshots/sign-in.png" alt="Sign-in page" width="400">                              | <img src="docs/screenshots/flight-form.png" alt="Flight details form" width="400">         |
| **Review**                                                                                           | **Result on a phone**                                                                      |
| <img src="docs/screenshots/review.png" alt="Review page with a Change link on each row" width="400"> | <img src="docs/screenshots/success-phone.png" alt="Success screen on a phone" width="180"> |

## Try it

1. Open the live app and sign in with an account from the delivery email.
2. Enter a flight and select **Review flight details**. To see a warning, try American Airlines with flight DL1234.
3. Check the summary, use **Change** to correct a row, then select **Confirm and send**.

The live app sends a real submission. After a success, the flight page in that tab shows **Already submitted** until you sign out.

For repeated submissions and the failure screens, use the sandbox. It uses the same accounts and answers in the browser, so nothing reaches the API. Sign in, then add `?mock=` to the `/flight` address, for example `/flight?mock=reject`:

| `?mock=`    | Answer                      | Screen                                              |
| ----------- | --------------------------- | --------------------------------------------------- |
| _(none)_    | 200 `true`                  | Flight details received                             |
| `reject`    | 200 `false`                 | Your details were not accepted                      |
| `invalid`   | 400                         | We couldn't complete your submission                |
| `refused`   | 401                         | There's a problem with our service                  |
| `server`    | 500                         | We couldn't confirm that your details were received |
| `network`   | No connection               | We couldn't confirm that your details were received |
| `timeout`   | No answer within 20 seconds | We couldn't confirm that your details were received |
| `malformed` | 200 with an HTML body       | We couldn't confirm that your details were received |

To see the offline screen, turn off the network before **Confirm and send**. To switch scenarios after a result, sign out and sign in again. The sandbox expires 30 days after its last deploy; `npm start` runs the same mock mode locally.

## Features

- Hints for the usual mistakes: the last flight of a connection, the arrival date after an overnight flight, and local arrival time.
- Airline suggestions for 48 airlines, a warning when the flight number's code belongs to another airline, and any airline name still accepted.
- Validation for format and for dates before yesterday; warnings for unusual values never block a submission.
- A review step showing exactly what will be sent, with a Change link on every row.
- Only HTTP 2xx with the body `true` counts as received. Rejections, errors, timeouts and being offline each have their own screen and keep the guest's entries.
- One request at a time, no automatic retries, and a per-tab marker so a refresh does not send again.
- Keyboard and screen-reader support, checked with VoiceOver on iOS and macOS, at 320 px and at 200 % zoom.

## Run locally

Requires Node 22.22.3+, 24.15+ or 26+ (`.nvmrc` pins 22.23.2) and npm 10.

```bash
npm ci
npm start      # http://localhost:4200, mock mode: nothing is sent
```

Signing in uses the real Firebase project; the delivery accounts work on `localhost:4200`. A production build needs the challenge token and is made by the owner ([release steps](docs/architecture.md#release-and-rollback)).

## Testing

```bash
npm run lint
npm run test:ci                   # 272 unit and component tests
npx playwright install chromium   # once
npm run e2e                       # 27 browser tests against the Firebase Auth Emulator
```

CI runs these on every pull request, together with both builds and a scan that fails if the production bundle contains mock or test code. One live submission returned HTTP 200 `true`. Manual checks on desktop Chrome and iPhone Safari, and what was not tested, are in [docs/testing.md](docs/testing.md).

## Trade-offs and limitations

- The assessment provides hosting and no backend, so the browser calls the API directly and the token is visible in the bundle. It is kept out of Git ([security](docs/security.md#token-exposure)).
- Sign-in protects the screens, not the API: requests carry no Firebase credential.
- The supplied contract has no guest or reservation identifier, so nothing in the request links a submission to the signed-in guest.
- Duplicate protection is per tab and best effort. A new tab, another device or signing in again can send the same details.
- Only the success answer was verified live. The rejection answer (`false`) has only been seen from the mock, so any unclear answer is shown as not confirmed.
- Accounts are created in advance, there is no password reset, and the session ends when the tab closes.
- The Content Security Policy covers framing only.

## Next steps

- Send submissions through a server function that verifies the guest's ID token, keeps the credential in Secret Manager and adds the reservation and an idempotency key.
- Replace pre-created accounts with reservation-bound invitation links.
- Allow corrections or several flights per party once the business rules are known.
- Show a representative contact where guests are told to get in touch.
- Move the airline field into its own component.

## Documentation

- [Architecture](docs/architecture.md): diagrams, validation and outcome rules, environments, release steps and decisions
- [Security](docs/security.md): token exposure, authentication boundary, duplicates, headers and dependencies
- [Testing](docs/testing.md): automated coverage, manual checks, live evidence and pending checks

## AI assistance

Developed with an AI coding assistant for planning, code generation and review. I reviewed, tested and committed every change.
