# Security notes

Known limitations and security decisions, as released. Last reviewed 2026-12-23.

## Challenge token exposure

**Decision:** the browser calls the assessment API directly. The API's CORS answers allow cross-origin requests (observed in the preflight and the live submission), and the assessment requires Firebase Hosting without providing a backend.

**Consequence:** the token is not a secret in the deployed application. It is compiled into the production JavaScript bundle and sent as a request header, so any user of the site can read it with browser developer tools. Keeping it out of Git prevents accidental disclosure through the repository; it does not protect the token at runtime.

**Authentication scope:** Firebase Authentication and the route guards control access to the application's screens. Requests to the assessment API carry the `token` and `candidate` headers and no Firebase credential, so the API cannot check the Firebase session. Its authorization rules are not documented and were not tested beyond the one live submission.

**Production alternative:** the browser would call a server-side function that verifies the user's Firebase ID token, checks the user is entitled to submit for that reservation, validates the payload, and calls the downstream API with a credential held in a secret manager. This requires a backend and a paid Firebase plan, and is out of scope for this assessment.

**Live verification:** one submission on 2026-12-23 from a local production-configured build (`ng serve --configuration production`), not the deployed site. The browser sent a CORS preflight, then the POST with the `token` and `candidate` headers; the API answered HTTP 200, `application/json`, body `true`, with `Access-Control-Allow-Origin: *`. No other live submissions were made. A rejection was not provoked, so its exact form is unverified, and the app shows anything other than 2xx `true` as not accepted, failed or not confirmed.

## Mock builds cannot reach the assessment API

The development and uat builds (local runs and preview deployments) never send a submission to the assessment API:

- They submit to a same-origin placeholder URL (`/mock-api/flightInfoChallenge`), not the real endpoint, and carry a placeholder token. Even if the mock were removed, a request could only reach this site.
- The mock interceptor answers every request whose URL contains `flightInfoChallenge`, including the real endpoint URL, and never forwards it.
- CI checks that the production bundle contains the real endpoint and none of the mock code or demo banner.

## Browser tests cannot reach the assessment API or Firebase

The `e2e` build exists only for the browser tests. Three files replace their real versions in that build alone (angular.json `fileReplacements`): the environment (a same-origin placeholder URL and a placeholder token), the Firebase config (a `demo-` project) and the emulator hook (connects to the local Auth Emulator). The development, uat and production builds use the real files; CI fails if the production bundle contains any e2e value. During the tests, Playwright blocks every request that is not to the app or the emulator.

## Security headers and Content Security Policy

Firebase Hosting sends these on every response (`firebase.json`), checked on the UAT preview on 2026-12-22: `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'` (no framing, against clickjacking), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` turning off camera, microphone and location, `X-Robots-Tag: noindex`, and HSTS (added by Firebase Hosting).

**Caching**, checked on the same preview: `index.html` (and every other path) is sent with `Cache-Control: no-cache`, so the browser revalidates it on every visit and a new deploy reaches guests on their next load. The hashed JavaScript and CSS files are sent with `public, max-age=31536000, immutable`. That is safe because the build gives each file a new name whenever its content changes (`outputHashing: all`), and the fresh `index.html` points to the new names. The HTML holds no guest data, so `no-cache` (revalidate) is enough and `no-store` is not needed. One limit, from the configuration (not tested): the catch-all rewrite to `index.html` means a request for a `.js` file that no longer exists is answered with the HTML page under the long-cache rule. Only a tab left open across a deploy could ask for one. The flight page is such a file (loaded on demand); its loader recognises the failed download, reloads once, and otherwise shows a Reload page button (`page-load.ts`).

**The CSP controls framing only.** A full policy (`script-src 'self'` and a `connect-src` allowlist) was reviewed and not added:

- The production `index.html` has an inline script and style block that Angular adds to load the stylesheet without blocking the first paint. `script-src 'self'` would block that script and leave the page partly unstyled. It would need a hash that changes with Angular updates, or turning off that build optimization.
- `connect-src` would have to list Firebase Authentication (`identitytoolkit.googleapis.com`, `securetoken.googleapis.com`) and the assessment API, and be updated if Firebase features such as reCAPTCHA are turned on.
- What it would protect against is limited here: the app loads no third-party scripts, Angular escapes all displayed values, and the code uses no `innerHTML` or sanitizer bypass.

A full CSP is a production improvement. It should be added with the hash or nonce support Angular provides and checked on a preview before release.

## Duplicate submissions

The application only reduces accidental duplicates in one browser tab: one request at a time, no automatic retries, disabled buttons while sending, a best-effort "Leave site?" prompt, and a per-tab marker so a refresh shows the earlier result instead of the form. The marker needs session storage: if the browser blocks it or it is full, a refresh shows the form again with no duplicate warning, so the guest copy never promises that a refresh is safe. This is **not server-side idempotency**. A new tab, another device, or signing out and back in can send the same details again, and an uncertain outcome may already have been recorded. Real deduplication needs the API to accept an idempotency key or detect repeats; the assessment API does not document one, so none is sent.

## Dependencies shipped to the browser

| Package                                                          | Version          | Why                                                                                     |
| ---------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------- |
| `@angular/core`, `common`, `forms`, `router`, `platform-browser` | ^22.3.0 (locked) | The application framework                                                               |
| `@angular/aria`                                                  | 22.3.4 (exact)   | Accessible airline suggestions ([ADR-002](architecture.md#adr-002-airline-suggestions)) |
| `@angular/cdk`                                                   | 22.3.4 (exact)   | Required by `@angular/aria`, which needs this exact version                             |
| `firebase`                                                       | 13.5.1           | Authentication                                                                          |
| `rxjs`, `tslib`                                                  | locked           | Used by Angular                                                                         |

`@angular/aria` and `@angular/cdk` are published by the Angular team under the MIT licence, have no install scripts and added no new packages (the CDK's `parse5` was already installed for the build tools). Exact versions mean an update is a deliberate change: both must move together, with Angular.

## Dependency audit

**Assessed:** 2026-12-23, `npm audit`, Node 22.23.2, npm 10.9.8 (first run 2026-12-22, same results).

| Scope                                                    | Result                 |
| -------------------------------------------------------- | ---------------------- |
| Packages shipped to the browser (`npm audit --omit=dev`) | 0 vulnerabilities      |
| Development tools                                        | 13 moderate advisories |

Adding `@angular/aria` and `@angular/cdk`, and the development-only `@playwright/test` 1.66.1 (2026-12-22), changed neither result.

The development advisories come from two transitive packages:

- `glob` 9.0.0–13.0.7, [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), via `firebase-tools` (`archiver`, `exegesis`).
- `minimatch` 7.0.0–11.0.7, [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), via `firebase-tools` and `typescript-eslint`.

**Exposure:** these packages run only on developer machines and in CI, against the project's own files. None of them is included in the deployed application.

**Mitigation:**

- `npm audit fix --force` is not applied, because it would downgrade `firebase-tools` from 16 to 13, a breaking change.
- The audit is repeated before release, and the affected tools are updated when fixed versions are published.
