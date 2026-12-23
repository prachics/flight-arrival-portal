# Testing

## Summary

Production runs commit `c796518`, deployed on 2026-12-23.

| Verification             | Type        | Result                                                                               |
| ------------------------ | ----------- | ------------------------------------------------------------------------------------ |
| Unit and component tests | Automated   | 272 pass (Vitest)                                                                    |
| Browser tests            | Automated   | 27 pass (Playwright, Chromium, desktop and phone) against the Firebase Auth Emulator |
| CI                       | Automated   | Lint, tests, both builds and a production bundle scan on every pull request: pass    |
| Sandbox checks           | Manual      | Pass ([details](#manual-verification))                                               |
| Live API                 | Manual      | Two submissions, both received ([details](#live-api))                                |
| Production               | See section | Pass ([details](#production))                                                        |

## Commands

```bash
npm run lint
npm run test:ci                   # unit and component tests
npx playwright install chromium   # once
npm run e2e                       # browser tests; starts the builds and the Auth Emulator
```

Automated tests make no external requests: Firebase and the assessment API are replaced by fakes, and browser tests block requests outside the app and the emulator.

## Automated coverage

| Area               | What the tests check                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Sign-in and routes | Guards wait for the sign-in state; redirects; one message for every account error; sign-out clears the guest's data |
| API contract       | Method, URL, `token` and `candidate` headers and body; blank comments omitted; dates unchanged across time zones    |
| Validation         | Every rule at its boundaries; warnings never block; the error summary and focus                                     |
| Outcomes           | Every status and body mapping; only 2xx `true` is success; each outcome screen                                      |
| Resubmission       | One request at a time; no retries; the refresh marker, including rejections; Back and Forward never resend          |
| Airline field      | Matching, keyboard selection and the mismatch warning                                                               |
| Builds             | Mock code fails closed; CI fails if the production bundle contains mock or test code                                |

## Manual verification

On the sandbox in mock mode unless stated, in desktop Chrome on macOS and Safari on an iPhone.

| Area                                                                                                    | Result |
| ------------------------------------------------------------------------------------------------------- | ------ |
| Sign-in with both accounts, the shared error message, refresh, a new session, sign-out then Back        | Pass   |
| Sign-up refused (`ADMIN_ONLY_OPERATION`); the restricted API key works on localhost and the sandbox     | Pass   |
| Flight form: errors, warnings, review and Edit, phone and desktop layouts, iPhone date and time pickers | Pass   |
| Every outcome screen, offline recovery and refresh while sending                                        | Pass   |
| Rejection handling after the fix: review and reload                                                     | Pass   |
| Airline suggestions with keyboard, mouse and VoiceOver on iPhone                                        | Pass   |
| Accessibility: keyboard only, VoiceOver on iOS and macOS, narrow screens and 200 % zoom                 | Pass   |

## Live API

One submission with synthetic flight details, from a local production-configured build, returned HTTP 200, `application/json`, body `true`, after a CORS preflight. With the token file empty, the app sent nothing and showed "Submissions aren't available right now". A second, from the deployed site with a test account and labelled synthetic details, showed "Flight details received" with the correct summary, a screen shown only for 2xx `true`. No other live submissions were made.

## Production

| Check                                                                       | Type        | Result |
| --------------------------------------------------------------------------- | ----------- | ------ |
| Bundle: real endpoint, no mock or test values, no source maps, under 500 kB | AI-assisted | Pass   |
| The served bundle is the scanned build                                      | AI-assisted | Pass   |
| `/`, `/sign-in` and `/flight` return HTTP 200 with the security headers     | AI-assisted | Pass   |
| Both reviewer accounts, refresh and token renewal                           | Manual      | Pass   |
| One live submission from the deployed site                                  | Manual      | Pass   |

## Limitations

- Only the success answer was observed live; rejection and error answers are verified against the mock.
- The revised wording on the not confirmed, not accepted and service-problem screens is unit-tested but was not rechecked by hand.
- Not tested by hand: Android devices, screen readers other than VoiceOver, browser autofill and a first-time user on a phone. Browser tests run in Chromium only.
- Duplicate protection is per tab; there is no server-side idempotency to test.
