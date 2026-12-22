# Security notes

Living document. It records known limitations and decisions as the application is built.

## Challenge token exposure

**Decision:** the browser calls the assessment API directly. The API allows cross-origin requests, and the assessment requires Firebase Hosting without providing a backend.

**Consequence:** the token is not a secret in the deployed application. It is compiled into the production JavaScript bundle and sent as a request header, so any user of the site can read it with browser developer tools. Keeping it out of Git prevents accidental disclosure through the repository; it does not protect the token at runtime.

**Authentication scope:** Firebase Authentication and the route guard (in progress) control access to the application's screens. The assessment API does not check the Firebase session, so anyone holding the token can call it without signing in.

**Production alternative:** the browser would call a server-side function that verifies the user's Firebase ID token, checks the user is entitled to submit for that reservation, validates the payload, and calls the downstream API with a credential held in a secret manager. This requires a backend and a paid Firebase plan, and is out of scope for this assessment.

## Mock builds cannot reach the assessment API

The development and uat builds (local runs and preview deployments) never send a submission to the assessment API:

- They submit to a same-origin placeholder URL (`/mock-api/flightInfoChallenge`), not the real endpoint, and carry a placeholder token. Even if the mock were removed, a request could only reach this site.
- The mock interceptor answers every request whose URL contains `flightInfoChallenge`, including the real endpoint URL, and never forwards it.
- CI checks that the production bundle contains the real endpoint and none of the mock code or demo banner.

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

**Assessed:** 2026-12-22, `npm audit`, Node 22.23.2, npm 10.9.8.

| Scope                                                    | Result                 |
| -------------------------------------------------------- | ---------------------- |
| Packages shipped to the browser (`npm audit --omit=dev`) | 0 vulnerabilities      |
| Development tools                                        | 13 moderate advisories |

Adding `@angular/aria` and `@angular/cdk` (2026-12-22) changed neither result.

The development advisories come from two transitive packages:

- `glob` 9.0.0–13.0.7, [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), via `firebase-tools` (`archiver`, `exegesis`).
- `minimatch` 7.0.0–11.0.7, [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), via `firebase-tools` and `typescript-eslint`.

**Exposure:** these packages run only on developer machines and in CI, against the project's own files. None of them is included in the deployed application.

**Mitigation:**

- `npm audit fix --force` is not applied, because it would downgrade `firebase-tools` from 16 to 13, a breaking change.
- The audit is repeated before release, and the affected tools are updated when fixed versions are published.
