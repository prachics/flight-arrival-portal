# Security

Known limitations and the controls in place. Last reviewed 2026-12-23.

## Token exposure

The browser calls the assessment API directly ([ADR-003](architecture.md#adr-003-direct-browser-call-to-the-assessment-api)), so the challenge token is compiled into the production bundle and sent as a request header. Anyone using the site can read it with the browser's developer tools. The token is kept out of Git (`challenge.local.ts` is gitignored), which prevents disclosure through the repository, not at runtime.

## Authentication boundary

Firebase Authentication and the route guards control which screens are shown. Requests to the API carry only the `token` and `candidate` headers, so the API cannot check who is signed in. Its authorization rules are not documented and were not tested beyond the one live submission.

- Sign-up is disabled in the Firebase project, so the public web config cannot create accounts.
- The browser API key is restricted to the production site, the sandbox and `localhost:4200`, and to the two sign-in APIs. The restriction checks the `Referer` header, so it stops other websites, not a script that sets the header.
- The supplied contract has no guest or reservation identifier, so nothing in the request links a submission to the signed-in guest. Whether the backend associates submissions in another way is not documented.

Live evidence: one submission on 2026-12-23 from a local production-configured build (`ng serve --configuration production`), not the deployed site. The browser sent a CORS preflight, then the POST; the API answered HTTP 200, `application/json`, body `true`, with `Access-Control-Allow-Origin: *`. No other live submissions were made, so the rejection and error answers are unverified.

## Duplicate submissions

The app reduces accidental duplicates in one browser tab: one request at a time, no automatic retries, buttons disabled while sending, a best-effort "Leave site?" prompt, and the per-tab marker described in [Refresh and navigation](architecture.md#refresh-and-navigation). This is not idempotency. A new tab, another device, or signing out and in again can send the same details, and a "not confirmed" attempt may already have been recorded. Real deduplication needs the API to accept an idempotency key or detect repeats; it documents neither, so none is sent.

## Mock and test builds cannot reach the API

- The development and sandbox builds post to a same-origin placeholder (`/mock-api/flightInfoChallenge`) with a placeholder token. The mock interceptor answers any request whose URL contains `flightInfoChallenge`, including the real endpoint, and never forwards it.
- The browser-test build replaces the environment, the Firebase config (a `demo-` project) and the emulator hook, and Playwright blocks every request that is not to the app or the Auth Emulator.
- CI fails if the production bundle lacks the real endpoint or contains any mock, demo or test value.

## Headers and Content Security Policy

Firebase Hosting sends `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` that turns off camera, microphone and location, `X-Robots-Tag: noindex`, and HSTS. `index.html` is sent with `Cache-Control: no-cache`, so a new deploy reaches guests on their next load; hashed JavaScript and CSS files are cached for a year.

The CSP covers framing only. A full policy was reviewed and not added: Angular's production `index.html` has an inline script that `script-src 'self'` would block without a hash, and `connect-src` would have to list the Firebase and API hosts. The app loads no third-party scripts, Angular escapes displayed values, and the code uses no `innerHTML`.

## Dependencies

Shipped to the browser: Angular 22 (`@angular/core`, `common`, `forms`, `router`, `platform-browser`), `@angular/aria` and `@angular/cdk` 22.3.4 (pinned exactly; they must move together), `firebase` 13.5.1, `rxjs` and `tslib`.

`npm audit` on 2026-12-23: no vulnerabilities in the shipped packages (`--omit=dev`). The development tools have 13 moderate advisories from `glob` ([GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4)) and `minimatch` ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4)), pulled in by `firebase-tools` and `typescript-eslint`. They run only on developer machines and in CI. `npm audit fix --force` is not applied because it would downgrade `firebase-tools` from 16 to 13.

## Production recommendations

- Send submissions through a server function that verifies the guest's Firebase ID token, checks the reservation, keeps the credential in Secret Manager and adds an idempotency key ([production design](architecture.md#production-design-not-implemented)).
- Replace pre-created accounts with reservation-bound invitation links.
- Add a full Content Security Policy with Angular's hash or nonce support.
