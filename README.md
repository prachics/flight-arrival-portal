# Flight Arrival Details

[![CI](https://github.com/prachics/flight-arrival-portal/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/prachics/flight-arrival-portal/actions/workflows/ci.yml)

A web application for vacation guests to submit their arrival flight details for airport transportation. Built as a coding assessment for Monster Reservations Group. It is not an official Monster service.

- **Live application:** https://flight-arrival-portal.web.app
- **Sandbox:** https://flight-arrival-portal--uat-wagiswjx.web.app
- **Stack:** Angular, TypeScript, Firebase Authentication, Firebase Hosting, Vitest and Playwright.

## Screenshots

| Sign in                                                                 | Flight details                                                                          |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/sign-in.png" width="400" alt="Sign-in page"> | <img src="docs/screenshots/flight-form.png" width="400" alt="Flight details form">      |
| **Review**                                                              | **Confirmation**                                                                        |
| <img src="docs/screenshots/review.png" width="400" alt="Review page">   | <img src="docs/screenshots/success-phone.png" width="180" alt="Confirmation on mobile"> |

## Try it

1. Sign in using the credentials provided in the delivery email.
2. Enter your flight information and review the details.
3. Confirm and send.

The live application contacts the assessment API. Use the sandbox for repeated submissions and failure testing.

After signing into the sandbox, append `?mock=reject`, `?mock=timeout`, `?mock=invalid` or `?mock=server` to `/flight` to simulate different outcomes. Additional scenarios include `refused`, `network` and `malformed`.

## Features

- Firebase authentication and protected routes.
- Guided flight entry with airline suggestions and validation.
- Review and correction before submission.
- Clear success, rejection and uncertain-result handling.
- Duplicate-submission safeguards and responsive, accessible design.

## Local development

Use the Node version specified in `.nvmrc`.

```bash
nvm use
npm ci
npm start
```

Open http://localhost:4200. Local development uses mock submissions and requires an existing Firebase account.

## Testing

```bash
npm run lint
npm run test:ci
npx playwright install chromium
npm run e2e
```

The test suite includes 272 unit and component tests and 27 browser tests. CI runs lint, automated tests, builds and production bundle checks.

Two live API submissions, one from a local production-configured build and one from the deployed application, were both received (`true`).

## Trade-offs and future improvements

The application calls the supplied API directly. The assessment token is excluded from Git but remains visible in the deployed browser bundle. Authentication protects the form, and duplicate protection is limited to the browser tab.

For a production system, I would introduce server-side API integration, reservation-bound authentication and server-side duplicate protection.

## Documentation

- [Architecture](docs/architecture.md)
- [Security](docs/security.md)
- [Testing](docs/testing.md)

## AI assistance

Developed with an AI coding assistant for planning, code generation and review. I reviewed, tested and committed every change.
