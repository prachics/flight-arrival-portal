# Testing

## Final verification summary

Status at release, 2026-12-23. The production site was built from commit `3d33734`. Later commits change documentation and comments only, and produce the same production bundle.

| Evidence                 | Result                                                                                                                                                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit and component tests | 265 pass (Vitest, 14 files). Firebase and the assessment API are replaced by fakes.                                                                                                                                                                                    |
| Browser tests            | 27 pass (Playwright, Chromium): desktop, phone (Pixel 7) and mock-mode projects, against the Firebase Auth Emulator. Every request outside the app and the emulator is blocked.                                                                                        |
| CI                       | Green on `main` at `3d33734`: lint, unit tests, uat and production builds, a scan of the production bundle for mock and test code, and the browser tests.                                                                                                              |
| Live API                 | One submission from a local production-configured build (`ng serve --configuration production`), not the deployed site: HTTP 200, JSON body `true`, after a CORS preflight. The rejection and error answers were not provoked ([details](#live-verification-issue-8)). |
| Production site          | Headers, routes and bundle checked after deploy (see below). Sign-in with the reviewer accounts on production: **pending**, recorded after the owner's check.                                                                                                          |

### Coverage by requirement

**Automated** runs in CI on every pull request. **Manual** checks were performed and recorded by Prachi Saibewar on the UAT preview or locally. **Independent** checks were made by a separate reviewer on the UAT preview. Nothing is marked passed unless it was performed.

| Requirement                                      | Automated                                                                                                             | Manual and independent                                                                                                                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Only signed-in guests reach the form             | Guards wait for the sign-in state; redirects both ways; sign-out re-protects the page                                 | A1–A10 pass on UAT. After the API key restriction, A1, A2 and A4 pass on localhost and UAT; A11 (token refresh) only partly ([details](#retest-after-api-key-restrictions-issue-7)) |
| Generic sign-in errors; sign-up disabled         | One message for every account error; too-many-attempts has its own                                                    | A3 and A9 pass (sign-up refused with `ADMIN_ONLY_OPERATION`)                                                                                                                        |
| Exact contract: URL, `token`, `candidate`, body  | Method, URL, headers and body asserted; blank comments omitted; dates unchanged in three time zones (UTC−5 to UTC+14) | Live submission (above)                                                                                                                                                             |
| Guidance, validation and warnings                | Every hard rule and soft warning; error summary and focus; fields don't move while errors are fixed                   | B1, B3, B6 and D4 pass; P6 and P9 on desktop                                                                                                                                        |
| Honest outcomes                                  | Every status mapped; only 2xx `true` is success; every outcome screen, its copy and its focus                         | C1–C9 and C12 pass on UAT (mock mode); the no-token screen seen during the live check                                                                                               |
| Accidental resubmission, per tab (best effort)   | One request while sending; no retries; refresh marker; Back and Forward never resend; second guest isolated           | C9 and C11 pass                                                                                                                                                                     |
| Airline suggestions and flight-number assistance | Matching and ranking; keyboard picking without submitting; mismatch and "Use DL1234" offers                           | D1, D2 (iPhone, with and without VoiceOver) and D4 pass                                                                                                                             |
| Accessibility and mobile                         | Focus moves to each new heading; live announcements; phone flows with no sideways scrolling                           | D5 keyboard only, D6 VoiceOver (iOS and macOS), D7 320 px, 375 px and 200 % zoom pass                                                                                               |
| Mock and production builds kept apart            | Interceptor fails closed; environment wiring; CI production bundle scan; mock-mode browser project                    | Production bundle scanned before the deploy                                                                                                                                         |
| Page code fails to download                      | One automatic reload, then a Reload page screen with no loop                                                          | L1–L4 not run (covered by the browser tests)                                                                                                                                        |

**Not run, or only partly run:** D3 (an unlisted airline, manually; it is covered by unit tests), D9 (a first-time user on a phone without help), P5 (airline suggestions with touch and VoiceOver; D2 covers suggestions with VoiceOver), P3 (VoiceOver after sign-in), P6 and P9 on iPhone, P10 with autofill, D8 and B4 for a past date and a half-filled date on iPhone, and L1–L4.

### Production checks

| Check                                                                                                | Result                                                                                               |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Production bundle before deploy: real endpoint present; no mock, demo or test values; no source maps | Pass, 2026-12-23. Initial bundle about 446.5 kB (about 116 kB transferred), under the 500 kB budget. |
| `/`, `/sign-in` and `/flight` after deploy                                                           | HTTP 200, 2026-12-23                                                                                 |
| Served bundle is the scanned build                                                                   | Pass: the same `main` file name                                                                      |
| Security headers                                                                                     | Pass: the same values as the preview ([below](#preview-response-headers))                            |
| Sign-in with both reviewer accounts, refresh and token refresh (A1, A2, A4, A11)                     | Pending: performed by the owner before delivery                                                      |

The sections below are the detailed records from each issue, kept as evidence.

## Automated

**Totals on 2026-12-23** (see the [summary](#final-verification-summary)): 265 unit and component tests, 27 browser tests (desktop, phone and mock projects), lint clean.

`npm run test:ci` runs the unit and component tests (Vitest, jsdom). Firebase is replaced by an in-memory fake, and no test contacts Firebase or the assessment API. CI runs them on every pull request.

### Sign-in and protected route

| Behavior                                                                                                      | Test                                                       |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| "Checking your sign-in…" shows, and no page renders, until the auth state is ready                            | `app.spec.ts`                                              |
| Guards do not decide before the auth state is ready                                                           | `auth.guards.spec.ts`                                      |
| Signed out: a direct visit to `/flight` lands on sign-in                                                      | `app.spec.ts`, `auth.guards.spec.ts`                       |
| Fresh session (nothing saved) starts at sign-in                                                               | `app.spec.ts`                                              |
| Refresh: a restored session opens `/flight` without signing in again                                          | `app.spec.ts`, `auth.guards.spec.ts`                       |
| Session persistence is configured as `browserSessionPersistence`                                              | `auth.service.spec.ts`                                     |
| Signed in: `/sign-in` goes to the form                                                                        | `app.spec.ts`, `auth.guards.spec.ts`                       |
| Invalid credentials: one generic message for every account error; too-many-attempts has its own               | `sign-in.spec.ts`, `auth-errors.spec.ts`                   |
| Sign-out removes the guest's `fap.*` data, keeps unrelated keys, returns to sign-in and re-protects `/flight` | `app.spec.ts`, `auth.service.spec.ts`, `user-data.spec.ts` |
| Sign-out then Back does not reopen the form                                                                   | `app.spec.ts`                                              |
| User isolation: a different user signing in clears the previous guest's data                                  | `auth.service.spec.ts`                                     |
| Repeated clicks send one sign-in request; the button is disabled while signing in                             | `sign-in.spec.ts`                                          |
| Validation messages, error summary focus, `Error:` title prefix, Show password                                | `sign-in.spec.ts`                                          |

### Flight form (Issue 4)

| Behavior                                                                                                                                                                                                                                                                                   | Test                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| Every hard rule and its exact message, with boundaries (100/101, 10/11, 1000/1001 characters; Feb 29 in leap and non-leap years; 0 and 1)                                                                                                                                                  | `flight-rules.spec.ts`   |
| Flight numbers: alphanumeric designators (U2, 3U, B6), three-letter codes, leading zeros, spaces and hyphens are valid; normalization                                                                                                                                                      | `flight-rules.spec.ts`   |
| Number of people: decimals, signs, exponents, hex, separators, full-width digits and unsafe integers (2^53) are rejected                                                                                                                                                                   | `flight-rules.spec.ts`   |
| Warnings (past date, more than 12 months ahead, more than 10 people, unusual flight number) with boundaries; never shown over an error                                                                                                                                                     | `flight-rules.spec.ts`   |
| Payload: exactly five keys without comments, six with; `numOfGuests` is a number; blank comments omitted; no `Date` objects                                                                                                                                                                | `flight-payload.spec.ts` |
| Dates do not shift: payload, review date and "today" checked in UTC, America/New_York (UTC-5) and Pacific/Kiritimati (UTC+14)                                                                                                                                                              | `flight-payload.spec.ts` |
| Empty Continue: error summary in field order, focused, `Error:` title; links focus the field; hints and errors linked by `aria-describedby`                                                                                                                                                | `flight-page.spec.ts`    |
| No validation before the first Continue; afterwards errors clear or update as the guest corrects them, new errors wait until the field is left, a fixed field shows its warning, and the `Error:` title goes when all are fixed (the summary then says what to do next; see Batch A below) |
| Warnings appear after leaving the field, do not block Continue and are repeated on review                                                                                                                                                                                                  | `flight-page.spec.ts`    |
| Review shows the normalized values that will be sent, with the weekday and "Not provided"; its heading takes focus                                                                                                                                                                         | `flight-page.spec.ts`    |
| Edit details keeps every entry exactly as typed and focuses the form heading; invalid values never reach review                                                                                                                                                                            | `flight-page.spec.ts`    |
| Comments counter from 900 characters, including "too many", with comma separators ("2,000 characters too many")                                                                                                                                                                            | `flight-page.spec.ts`    |
| Narrow-screen guide: collapsed, before the first field, same content as the side panel; scheduled-time hint; past dates selectable (no `min`/`max`) and only warned                                                                                                                        | `flight-page.spec.ts`    |

### Submission and outcomes (Issue 5)

| Behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Test                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Exact contract URL; POST; `Content-Type: application/json` plus exactly the `token` and `candidate` headers; body of five keys, six with comments; response read as text                                                                                                                                                                                                                                                                                                  | `flight-submission.spec.ts`                                 |
| Classification: only a 2xx JSON `true` is success; `false` is not accepted; `"true"`, `1`, `{}`, empty, HTML, 204 and 3xx are uncertain; 400/422 couldn't complete; 401/403 service problem; 404, 408, 409, 429, 5xx, network error and 20-second timeout are uncertain                                                                                                                                                                                                   | `flight-submission.spec.ts`                                 |
| Nothing is sent when offline or when the build has no token; a second submit while one is in flight sends nothing; no automatic retry                                                                                                                                                                                                                                                                                                                                     | `flight-submission.spec.ts`, `flight-page-outcomes.spec.ts` |
| Blocked or full storage: a reload after success shows the form, never a false "Already submitted"; the uncertain screen still states the duplicate risk                                                                                                                                                                                                                                                                                                                   | `flight-page-outcomes.spec.ts`                              |
| Refresh marker: `in-progress` while sending, `submitted` after success, kept `in-progress` after every other sent outcome, untouched when nothing was sent; no flight details stored; other users' and malformed markers ignored; blocked or full storage does not stop sending or sign-out                                                                                                                                                                               | `flight-submission.spec.ts`, `user-data.spec.ts`            |
| Signing out or a user change while sending discards the answer, saves nothing, shows no outcome and returns to sign-in                                                                                                                                                                                                                                                                                                                                                    | `flight-submission.spec.ts`, `flight-page-outcomes.spec.ts` |
| Mock builds fail closed: same-origin mock URL and placeholder token in development and uat; the interceptor answers every challenge URL (including the real one) and never forwards it; an unknown `?mock=` name is never a success                                                                                                                                                                                                                                       | `flight-submission.spec.ts`, `mock-api.interceptor.spec.ts` |
| Every outcome screen: heading focused and announced, tab title, steps shown or hidden as designed, entries kept, no "nothing was sent" after a sent request, no status codes or technical terms in copy                                                                                                                                                                                                                                                                   | `flight-page-outcomes.spec.ts`                              |
| Submitting: same button shows "Submitting…" with `aria-disabled`, Edit details hidden, status announced; Sign out disabled; best-effort `beforeunload` only while sending                                                                                                                                                                                                                                                                                                 | `flight-page-outcomes.spec.ts`, `app.spec.ts`               |
| Uncertain and offline "Review and try again" return to review; every retry review after a sent, unconfirmed attempt (uncertain, not accepted, couldn't complete) shows the earlier-attempt lead and duplicate warning, offline does not. Full refresh flow: reload while sending → uncertain → "Enter your details again" opens an empty form (never an empty review) → re-entered details reach review with the warning, which survives Edit details and a second reload | `flight-page-outcomes.spec.ts`                              |
| Success: comments in the summary and copied text when entered, the airport-pickup note, no Sign out button (header only); Already submitted after a refresh, with the time and its own Sign out; Copy flight summary copies the submitted details and reports failure                                                                                                                                                                                                     | `flight-page-outcomes.spec.ts`                              |
| Demo banner in mock builds; the production bundle has the real endpoint and no mock code or banner (CI step)                                                                                                                                                                                                                                                                                                                                                              | `app.spec.ts`, `ci.yml`                                     |

Unit tests cannot prove real browser storage behavior or Firebase project settings. Those are covered by the manual checks below.

### Airline suggestions and mismatch (Issue 6)

| Behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Test                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| List integrity: unique two-character codes; every name, alias and code finds its own airline (no shared keys); suggestions sorted                                                                                                                                                                                                                                                                                                                                                                                                     | `airlines.spec.ts`     |
| Name matching ignores case, accents, spaces, hyphens and a trailing Airlines/Airways/Air; typed codes count; unlisted or partial names are unknown                                                                                                                                                                                                                                                                                                                                                                                    | `airlines.spec.ts`     |
| Flight-number code: two-character designators with a space, hyphen or leading zeros; three-letter designators, unknown codes and odd formats give none                                                                                                                                                                                                                                                                                                                                                                                | `airlines.spec.ts`     |
| Suggestion order: exact code first, then names and aliases that start with the text, then a later word; generic words ("airlines", "lines") match nothing; nothing for empty or unknown text                                                                                                                                                                                                                                                                                                                                          | `airlines.spec.ts`     |
| Mismatch warning only when both are valid, recognised and differ; none for the same airline typed differently, unlisted airlines, unknown codes, three-letter designators, unusual numbers or a field with an error; not a field warning                                                                                                                                                                                                                                                                                              | `flight-rules.spec.ts` |
| Combobox (Angular Aria): combobox role with label, hint, error and `aria-invalid` kept; "AA" lists only American Airlines, as "American Airlines, code AA"; arrow keys and Enter pick without submitting the form and return focus to the input; click picks; Escape keeps the text; an unlisted airline shows no list and Enter is not blocked; Edit details puts the form value back; the list fits above a phone keyboard (at least 3 rows) and refits when the visible area changes; the highlighted option is scrolled into view | `flight-page.spec.ts`  |
| The page: hint linked; free text reaches review unchanged; the mismatch shows under the pair once both fields are left, is linked to both, clears when they match, never blocks and repeats on review; empty date and time controls are marked empty until the form has a value                                                                                                                                                                                                                                                       | `flight-page.spec.ts`  |

### Browser tests (Issue 7)

`npm run e2e` runs Playwright in Chromium against the `e2e` build, which `ng serve` builds and serves on port 4300. CI runs them on every pull request.

- **Sign-in:** the Firebase Auth Emulator with a `demo-` project (`firebase emulators:start --only auth`). It is part of `firebase-tools` and runs on Node; it does not need Java. Each test creates its own synthetic account (`guest-<random>@example.test`, random password) in the emulator. No real Firebase project or account is used.
- **Submissions:** the e2e build posts to a same-origin placeholder (`/e2e-api/flightInfoChallenge`) with a placeholder token. Every test answers it from Playwright (success, rejection, 500, network failure or held), so the real service, response mapping and screens run unchanged.
- **Nothing leaves the machine:** every request to anything other than the app and the emulator is blocked, and the test fails if one is attempted. An uncaught page error also fails the test.
- **Failures:** a trace and screenshot are kept for failing tests only; CI uploads them as the `playwright-report` artifact for 7 days. They hold synthetic data and the placeholder token only.

| Behavior                                                                                                                                      | Test             |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| A signed-out visit to `/flight` lands on sign-in                                                                                              | `flows.spec.ts`  |
| Happy path: one POST with the exact headers (`token`, `candidate`, `Content-Type`) and contract body, then the success screen                 | `flows.spec.ts`  |
| A rejection (`false`) shows "not accepted"; Edit details returns every entry unchanged                                                        | `flows.spec.ts`  |
| A 500 and a network failure show "not confirmed", never success                                                                               | `flows.spec.ts`  |
| A double click, a forced click and Enter while sending send one request                                                                       | `flows.spec.ts`  |
| A refresh while sending first shows the browser's "Leave site?" prompt, then the "not confirmed" screen, and sends nothing more               | `flows.spec.ts`  |
| After sign-out, a second guest in the same tab gets an empty form, no `fap.*` data and no "Already submitted", also after a refresh           | `flows.spec.ts`  |
| Airline suggestions: "aa" lists only American Airlines; ArrowDown and Enter pick Delta Air Lines without submitting, focus stays in the input | `flows.spec.ts`  |
| Phone smoke (Pixel 7 viewport, touch): tap a suggestion, review, send; no sideways scrolling on the form, review or success screen            | `mobile.spec.ts` |

**Results:** 2026-12-22, 10 of 10 pass locally (Chromium 161, Playwright 1.66.1), and 30 of 30 with `CI=1 --repeat-each=3` from fresh servers. GitHub CI: 10 of 10 pass, with the 214 unit tests (PR #17, 2026-12-22). Each of these deliberate breaks made its test fail, and was then undone: no double-submit guard; no "Leave site?" prompt; sign-out keeping guest data; a guard that lets everyone in; a 500 counted as success; a request to an outside address (`.invalid`, which cannot resolve). Not covered: real Firebase sign-in (manual A1–A10), Safari and Firefox, real devices and screen readers (manual D2, D6, D8).

### UX polish, Batch A

Unit tests (`flight-rules.spec.ts`, `flight-page.spec.ts`, `sign-in.spec.ts`):

| Behavior                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A leading "Flight", "Flight number" or "Flight no." label (optional `#` or `:`) is dropped before validation; "Flight NO 123" keeps the airline code NO; "Flight" alone is still refused; "Flight 1234" no longer hits the length limit                                                                                                        |
| Airline suggestions use manual selection: "am" still lists Aeroméxico (code AM) first; nothing is highlighted or in `aria-activedescendant` before an arrow key; Enter then keeps the typed text, closes the list and doesn't submit; the first arrow key highlights the first suggestion and Enter picks it; typing again hides the highlight |
| After fixing errors, the summary space and the form card keep the heights measured after Continue; fixed errors leave the list and the fields at once; with every error fixed, the box says "Select Continue to check your details." and shows no error; the next valid Continue closes it                                                     |
| Every error fixed: the held summary space is given back, with the page scrolled up by exactly the amount the field moved, only when the page can scroll that far; otherwise it stays until the next Continue; it is not touched while any error is left                                                                                        |
| The flight page focuses its heading when it opens                                                                                                                                                                                                                                                                                              |
| The help panel lists where to find the details only; the rules it repeated (connection, overnight, scheduled local time) are stated once, beside their fields                                                                                                                                                                                  |
| Sign-in says "Use the email and password you were given." before the Email field, also while errors are shown                                                                                                                                                                                                                                  |

Browser tests:

| Behavior                                                                                                                                      | Test             |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| "am" + Enter keeps "am" (the highlighted Aeroméxico is not picked); ArrowDown then Enter picks a suggestion                                   | `flows.spec.ts`  |
| After sign-in, focus is on the "Your arrival flight" heading                                                                                  | `flows.spec.ts`  |
| Fixing each of five errors from the summary moves no field (under 1 px); no error stays on screen; "Flight DL 123" reaches review as `DL 123` | `flows.spec.ts`  |
| Phone (Pixel 7): fixing each of five errors never moves the field being fixed, including at the bottom of the page                            | `mobile.spec.ts` |
| Desktop and phone: once the last error is fixed, the blank summary space is given back (box and space the same height), field unmoved         | both             |
| The last error fixed near the top of the page: the space stays blank and the field doesn't move                                               | `flows.spec.ts`  |
| Sign out, then type email and password the moment sign-in appears: the typing is kept and sign-in succeeds                                    | `flows.spec.ts`  |

**Reproduced before the fix** (2026-12-22, Chromium, temporary test): after sign-in, focus was on `<body>` on desktop and phone. Fixing a field while the summary was in view moved it up 24 px. At the bottom of the phone page, removing a field's own message shortened the page and moved the field down 20 px.

**Results (first pass):** 2026-12-22, 225 of 225 unit tests, 14 of 14 browser tests locally, 42 of 42 with `CI=1 --repeat-each=3`. Each new browser test failed when its fix was removed, then passed again: no manual selection, no focus on load, no held heights (desktop and phone).

#### Independent review on UAT (version 418fd0653af58d14)

An independent reviewer retested the Batch A preview. Browser and device were not recorded, so these confirm the behavior, not real-iPhone or VoiceOver use (still "Not run" below).

Confirmed: custom favicon; sign-in instruction above Email; focus on the heading after sign-in; shorter, non-repeating instructions; Enter does not pick a highlighted airline; a leading "Flight" label is dropped; fields stay put while errors are fixed.

Two findings, both fixed in this branch:

1. **A large, mostly empty blue box once every error was fixed.** The box itself held the height measured after Continue. Now an outer space holds it and the box fits its text (one line, 56 px instead of 182 px in the browser tests). The spare space is given back as soon as the last error is fixed if the page can scroll up by as much, and the page is scrolled by exactly the amount the field moved, so the field stays put on screen (Safari has no scroll anchoring to do this). In the browser tests the page was scrolled 524 px (desktop) and 807 px (phone) at that point, so the space was given back. When the last fix is near the top, the space stays blank until the next Continue: white space, no blue box.
2. **Typing straight after sign-out was cleared.** Reproduced before the fix (2026-12-22, Chromium, temporary test): in 5 of 5 runs, text typed as soon as the sign-in heading appeared lost its start (for example `typed@example.test` became `example.test`). Cause: with zoneless change detection, a page inserted by the router got its first change detection a frame later (about 15 ms). In between, the inputs were on screen but not yet linked to the form, which then wrote its empty starting value over them. Only one sign-in page was created, so it was not a double navigation or an auth reset. A password manager's autofill could hit the same window. Fix: the router outlet's `activate` event runs that first change detection at once (`app.html`); no delay added. The new browser test failed 3 of 5 times without the fix, and passed 10 of 10 with it.

**Results:** 2026-12-22, 228 of 228 unit tests, 16 of 16 browser tests locally, 48 of 48 with `CI=1 --repeat-each=3`. Each new test failed when its fix was removed, then passed again: no immediate first change detection; space never given back (desktop and phone browser tests, and the unit test); no scroll compensation (caught by the unit test only: Chromium's scroll anchoring compensates by itself, Safari doesn't). Lint and Prettier clean. GitHub CI: not yet run for Batch A.

**Builds:** production 499.32 kB (127.50 kB transferred), under the unchanged 500 kB warning. uat 500.23 kB, 225 bytes over the warning (it also carries the mock API and demo banner); the budget was not changed. To make room, three pure refactors in `flight-page.ts`: the hint id is built from the field name instead of a lookup table, the date and time formatters are used directly, and page titles share one site-name suffix.

#### Manual checks (UAT preview)

A row is marked passed only after it has actually been performed. "Local" means the e2e build of the same code on localhost with the Firebase Auth Emulator, driven through browser automation; signing in on the preview needs the real test account, which the automation does not use.

| #   | Check                        | Steps                                                                                     | Expected                                                                                                        | Result                                                                                                                                                                                                                                                                                               |
| --- | ---------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | Favicon                      | Open the preview in Chrome and Safari; on iPhone, Share → Add to Home Screen              | The green plane mark in the tab and on the home screen, not the Angular logo                                    | Tab icon confirmed (independent review, UAT 418fd0653af58d14). 2026-12-22, UAT 6723dd7f47423017: the served page links favicon.ico, the green favicon.svg and apple-touch-icon.png, all HTTP 200 (tab not viewable: the automation extension replaces it). iPhone home screen not run                |
| P2  | Sign-in instruction          | Open sign-in; submit it empty                                                             | "Use the email and password you were given." shows above Email both times                                       | Confirmed (independent review, UAT 418fd0653af58d14); again 2026-12-22 on UAT 6723dd7f47423017, desktop Chrome                                                                                                                                                                                       |
| P3  | Focus after sign-in          | Sign in with the keyboard; with VoiceOver on, sign in                                     | Focus on "Your arrival flight"; VoiceOver reads the heading                                                     | Keyboard confirmed (independent review; again 2026-12-22, local, desktop Chrome: focus on the heading). VoiceOver not run                                                                                                                                                                            |
| P4  | Airline, keyboard            | Type "am", press Enter. Then ArrowDown, Enter                                             | First Enter: the list closes, "am" stays, the form isn't submitted. Then Aeroméxico is picked                   | Enter not picking confirmed (independent review; again 2026-12-22, local, desktop Chrome). With the list open, ArrowDown, Enter picks Aeroméxico without submitting. **Finding:** after Enter or Escape has closed the list, the first ArrowDown only reopens it; a second is needed (logged for V3) |
| P5  | Airline, touch and VoiceOver | On iPhone, type "del" and tap Delta; with VoiceOver, swipe to a suggestion and double-tap | The tapped airline fills the field                                                                              | Not run                                                                                                                                                                                                                                                                                              |
| P6  | Error summary                | On iPhone and desktop, Continue with an empty form; fix each field from the summary links | The field you are typing in doesn't jump; fixed errors disappear; then "Select Continue to check your details." | Desktop confirmed 2026-12-22 (local, Chrome): each field kept its position while typed into (579, 730 and 389 px); fixed errors disappeared; no inline error left. iPhone not run                                                                                                                    |
| P7  | "Flight" label               | Enter "Flight DL 123", Continue                                                           | Review shows `DL 123`                                                                                           | Confirmed (independent review, UAT 418fd0653af58d14); again 2026-12-22, local: `Flight DL 123` shows as `DL 123`                                                                                                                                                                                     |
| P8  | Shorter instructions         | Read the form hints and "Where to find these details"                                     | Connection, overnight and scheduled local time each appear once                                                 | Confirmed (independent review, UAT 418fd0653af58d14); again 2026-12-22, local, desktop: each appears once                                                                                                                                                                                            |
| P9  | Summary box after fixes      | On desktop and iPhone, Continue with an empty form; fix each field from the summary links | The box shrinks to one line; the field you are typing in doesn't jump                                           | Desktop confirmed 2026-12-22 (local, Chrome): box 182 → 56 px, one line; spare space given back (0 px); the page scrolled 126 px, so the field stayed at 389 px. iPhone not run                                                                                                                      |
| P10 | Typing after sign-out        | Sign in, Sign out, then type or autofill at once                                          | Nothing typed or autofilled is cleared                                                                          | Typing confirmed 2026-12-22 (local, Chrome): typed as soon as sign-in appeared, the email was kept, and signing in again worked. Autofill not run                                                                                                                                                    |

### UX polish, B0: lazy loading the flight page

The flight page (with Angular Aria) is a lazy route. Sign-in starts its download alongside the sign-in request. A failed download reloads once, then shows a "Page didn't load" screen with a manual Reload page button (`src/app/page-load.ts`).

| Test                                                                                                                                        | Where                     |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Chunk errors recognized in Chrome, Firefox and Safari wording; other errors left to the router                                              | `page-load.spec.ts`       |
| Online: one reload to the failed address, recorded; failing again: the screen, never a second reload; offline or storage blocked: no reload | `page-load.spec.ts`       |
| The record is removed once the page has loaded                                                                                              | `page-load.spec.ts`       |
| With the app's router settings: a failed page resolves to `false` (never a sign-in error); screen focused; Reload page works                | `page-load.spec.ts`       |
| Browser: the form's code is not in the first download, is fetched when sign-in starts, and again after a refresh                            | `e2e/page-load.spec.ts`   |
| Browser: a tab left open across a deploy (the file is answered with HTML, as Firebase does): one reload, then the form                      | `e2e/page-load.spec.ts`   |
| Browser: a download that keeps failing: one reload, the focused screen, no other reload; Reload page recovers                               | `e2e/page-load.spec.ts`   |
| Existing: sign-in, direct visit while signed out, refresh, sign-out and a second guest, heading focus, typing after sign-out                | `app.spec.ts`, `e2e/*.ts` |

**Results:** 2026-12-22, 238 of 238 unit tests, 19 of 19 browser tests locally (desktop and phone), 57 of 57 with `CI=1 --repeat-each=3`. Lint clean; Prettier clean for every changed file (`docs/design/mockup.html` was already unformatted and is untouched). Each new protection was removed once to confirm a test fails: the flight page back in the first download (browser test fails), no reload record (2 unit tests and the browser test fail), a failed navigation throwing again (2 unit tests fail); files restored afterwards. GitHub CI: not yet run.

**Builds:**

| Build      | Initial before | Initial now                    | Flight page (lazy)  | Total     |
| ---------- | -------------- | ------------------------------ | ------------------- | --------- |
| production | 499.32 kB      | 438.36 kB (114.61 kB transfer) | 64.43 kB (16.40 kB) | 502.79 kB |
| uat        | 500.23 kB      | 439.26 kB (114.90 kB transfer) | 64.43 kB (16.41 kB) | 503.69 kB |

The 500 kB budget is unchanged; the uat warning is gone. Release scan (every file in the production output, lazy file included): the real endpoint is present; no mock, demo, e2e, emulator, `demo-api-key`, `example.test` or synthetic-password text. CI now scans for the same list.

#### Manual checks (UAT preview)

A row is marked passed only after it has actually been performed.

| #   | Check                | Steps                                                                                                                       | Expected                                                                       | Result  |
| --- | -------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------- |
| L1  | Download on sign-in  | DevTools → Network, filter JS. Open sign-in, then sign in                                                                   | The form's file (`chunk-…`, about 16 kB) appears only after Sign in            | Not run |
| L2  | Refresh and sign-out | On the form, reload. Then sign out and sign in again                                                                        | The form opens each time; focus on its heading after sign-in                   | Not run |
| L3  | Failed download      | DevTools → Network → right-click the form's file → Block request URL. Sign out, sign in. Then unblock and press Reload page | One reload, then "This page didn't finish loading"; Reload page opens the form | Not run |
| L4  | iPhone Safari        | Sign in on the preview                                                                                                      | The form opens                                                                 | Not run |

Offline before the form's file arrives is covered by a unit test only: going offline in DevTools would also stop the sign-in request.

### UX polish, visual redesign (V1–V4)

Built from the approved mockups, one stage per commit. Copy changes are in `docs/design/README.md`.

| Test                                                                                                                                                                                        | Where                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| V1: the header shows "Signed in as {email}" only while signed in, restored with the session, gone after sign-out                                                                            | `app.spec.ts`, `auth.service.spec.ts`     |
| V2: sign-in checklist panel, help line after Sign in, eye button keeps the name "Show password" and swaps its icon                                                                          | `sign-in.spec.ts`                         |
| V3: one collapsed help card above the form, with no rule repeated; Flight information and Travelers groups                                                                                  | `flight-page.spec.ts`                     |
| V3: travelers stepper: + on empty gives 1, − stops at 1, no maximum, uncountable text left alone, new count announced, warning at once                                                      | `flight-page.spec.ts`                     |
| V3: the page reports entries (typed values or review) to the header, and clears the flag when it closes                                                                                     | `flight-page.spec.ts`                     |
| V3: sign-out asks only with entries; Stay signed in keeps them; Sign out in the dialog signs out; the dialog closes if signed out elsewhere                                                 | `app.spec.ts`                             |
| V3 browser: the real dialog: Stay signed in focused, Escape keeps the entries and returns focus to Sign out, Sign out signs out                                                             | `e2e/flows.spec.ts`                       |
| V3 browser: fixing errors still moves nothing, now with the summary above the help card (layout tests use an airline with no suggestions, because an opening list scrolls itself into view) | `e2e/flows.spec.ts`, `e2e/mobile.spec.ts` |

| V4: review rows: one per field with exactly what is sent, Change buttons named per field, each warning once under its row | `flight-page.spec.ts` |
| V4: review has its own history entry; Back shows the form with entries kept; Forward rebuilds review, or shows the form's errors if a field became invalid; Change focuses its field | `flight-page.spec.ts` |
| V4: Back and Forward after success keep it; Back while sending changes nothing (one request); after a rejection Back shows the form, Forward the review with the earlier-attempt warning | `flight-page-outcomes.spec.ts` |
| V4 browser: Back and Forward around review on desktop and phone, a reload on `?step=review` shows the form, Change flight number, Back while sending and after success | `e2e/flows.spec.ts`, `e2e/mobile.spec.ts` |
| V4 browser: the phone progress bar reads "Step 1 of 3", then "Step 2 of 3" on review | `e2e/mobile.spec.ts` |

**Found by the layout tests in V3:** with the summary above the help card, Chrome's scroll anchoring picked a summary line as its reference; when a fixed error left the list, Chrome scrolled the page 24 px to follow the lines below it. Fixed with `overflow-anchor: none` on the summary space.

**Found in the V4 screenshots:** the phone progress bar read "Step 1 of 3" on review. CSS counters skip hidden steps, so the count never passed 1; each step now has its own label.

### Data quality and audit fixes

| Test                                                                                                                                                   | Where                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Arrival dates before yesterday are refused; yesterday only warns                                                                                       | `flight-rules.spec.ts`, `flight-page.spec.ts`   |
| A listed airline typed by name or alias is sent, and shown, by its listed name; codes and unlisted names as typed                                      | `flight-payload.spec.ts`, `flight-page.spec.ts` |
| "Use DL1234" is offered only for a number-only flight with an airline typed by name; not for a code such as "am"                                       | `flight-page.spec.ts`                           |
| `?mock=` stays in the address on review, Back and Forward, and after a reload on review                                                                | `flight-page.spec.ts`, `e2e/mock.spec.ts`       |
| Browser, `mock` project (uat mock on the Auth Emulator): the full `?mock=reject` flow, rejection twice with Edit in between, and the demo success line | `e2e/mock.spec.ts`                              |
| The production-like build shows no demo text on success                                                                                                | `e2e/flows.spec.ts`                             |
| Service-problem screens show the details and Copy flight summary                                                                                       | `flight-page-outcomes.spec.ts`                  |

The `mock` browser tests fail on the earlier code, where opening review dropped `?mock=` and every scenario looked like success.

## Live verification (Issue 8)

Performed 2026-12-23 by Prachi Saibewar, Chrome, a local production build (`ng serve --configuration production`, token in the gitignored local file, removed afterwards).

| Check                                          | Result                                                                                                                           |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| First attempts with the token file still empty | "Submissions aren't available right now"; no request to the API (the empty-token guard)                                          |
| One submission with synthetic flight details   | CORS preflight, then one POST with the `token` and `candidate` headers; HTTP 200, `application/json; charset=utf-8`, body `true` |
| Live submissions in total                      | 1                                                                                                                                |

Not verified: the API's rejection or error responses (not provoked on purpose).

## Manual acceptance: sign-in (UAT preview)

Run in a private window on the preview URL. Record the date, browser and result for each row. A row is marked passed only after it has actually been performed.

Use the **test account** for wrong-password checks. Repeated failures can temporarily lock an account (`too-many-requests`), and the reviewer accounts must stay usable.

| #   | Check                     | Steps                                                                                                                                | Expected                                                                                               | Result |
| --- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------ |
| A1  | Reviewer account 1        | Sign in                                                                                                                              | `/flight` opens, Sign out is visible                                                                   | Pass   |
| A2  | Reviewer account 2        | Sign out, sign in with account 2                                                                                                     | `/flight` opens                                                                                        | Pass   |
| A3  | Invalid credentials       | Test account with a wrong password; then an unknown email                                                                            | The same message both times: "Email or password is incorrect. Check them and try again."               | Pass   |
| A4  | Refresh persistence       | On `/flight`, reload                                                                                                                 | Still on `/flight`; no sign-in screen                                                                  | Pass   |
| A5  | Fresh browser session     | Close every private window, open a new one, go to the site. Also open the site in a new tab of a signed-in window                    | Sign-in screen both times. (A _duplicated_ tab copies the session; that is expected browser behavior.) | Pass   |
| A6  | Sign-out, then Back       | Sign out, press Back, then Forward                                                                                                   | Stays on sign-in; the form never shows                                                                 | Pass   |
| A7  | User isolation            | Sign in as account 1, sign out, sign in as account 2. DevTools → Application → Session storage                                       | No `fap.*` keys and no saved sign-in for account 1. Repeat after Issue 5, when submission state exists | Pass   |
| A8  | Repeated clicks           | Enter valid details, double-click Sign in quickly. DevTools → Network                                                                | One `accounts:signInWithPassword` request                                                              | Pass   |
| A9  | Account creation disabled | (a) Firebase console → Authentication → Settings → User actions: "Enable create (sign-up)" is off. (b) Run the sign-up attempt below | (a) Off. (b) HTTP 400 with `ADMIN_ONLY_OPERATION`; the user count stays at 3                           | Pass   |
| A10 | Keyboard and focus        | Tab through sign-in; submit empty                                                                                                    | Visible focus on every control; the error summary receives focus                                       | Pass   |

A9(b) sign-up attempt. It contacts Firebase only, never the assessment API. `<apiKey>` is the public value in `src/app/auth/firebase-config.ts`. The `Referer` header is needed once the key is restricted to the approved websites (Issue 7):

```bash
curl -s -X POST "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=<apiKey>" \
  -H "Content-Type: application/json" \
  -H "Referer: http://localhost:4200/" \
  -d '{"email":"signup-check@example.com","password":"Signup-check-2026","returnSecureToken":true}'
```

If it returns an `idToken` instead of an error, sign-up is enabled: delete `signup-check@example.com` in the console, turn sign-up off and run it again.

**Run:** 2026-12-22 by Prachi Saibewar, Chrome (Incognito), UAT preview channel `uat`. A7 is repeated after Issue 5.

### Preview response headers

Checked 2026-12-22 with one `curl -I` request to the preview root:

| Header                      | Value                                                                      |
| --------------------------- | -------------------------------------------------------------------------- |
| `cache-control`             | `no-cache`                                                                 |
| `content-security-policy`   | `frame-ancestors 'none'`                                                   |
| `x-frame-options`           | `DENY`                                                                     |
| `x-content-type-options`    | `nosniff`                                                                  |
| `referrer-policy`           | `strict-origin-when-cross-origin`                                          |
| `permissions-policy`        | `camera=(), microphone=(), geolocation=()`                                 |
| `x-robots-tag`              | `noindex`                                                                  |
| `strict-transport-security` | `max-age=31556926; includeSubDomains; preload` (added by Firebase Hosting) |

Rechecked 2026-12-22 (Issue 7) with one `curl -I` request to the preview root: the same values.

Hashed files, checked 2026-12-22 (Issue 7) with one `curl -I` request to `/main-E73HYQ7U.js`, the script listed in the last deploy (`.firebase/` cache): `content-type: text/javascript`, `content-length` 488057, `cache-control: public, max-age=31536000, immutable`, and the same security headers as above. The CSS file uses the same `firebase.json` rule; it was not requested separately.

### Retest after API key restrictions (Issue 7)

Set 2026-12-22 by Prachi Saibewar: the browser key accepts requests from four websites only (`flight-arrival-portal.web.app`, `flight-arrival-portal.firebaseapp.com`, the `uat` preview `flight-arrival-portal--uat-wagiswjx.web.app` and `http://localhost:4200`) and for two APIs only (Identity Toolkit and Token Service).

Repeat A1, A2, A4 and A11 (below) on every environment that uses the key.

| Environment             | A1, A2, A4 (sign-in, reviewer accounts, refresh) | A11 (token refresh)                                                     |
| ----------------------- | ------------------------------------------------ | ----------------------------------------------------------------------- |
| `http://localhost:4200` | Pass                                             | Step 4 pass; step 5 (new expiry) not recorded                           |
| UAT preview             | Pass                                             | Partly: both requests 200; staying on `/flight` and step 5 not recorded |
| Production              | Pending until release                            | Pending until release                                                   |

A11 results: on localhost, the token request returned 200, `accounts:lookup` returned 200, and the page stayed on `/flight`. On the UAT preview, the token request and `accounts:lookup` both returned 200; whether the page stayed on `/flight` was not recorded. The new expiry time (step 5) was not recorded on either.

A9 is a project setting, so it is checked once: after the restriction, (a) sign-up is still off and (b) the sign-up attempt, sent with `Referer: http://localhost:4200/` (an allowed website), returns HTTP 400 `ADMIN_ONLY_OPERATION`. Pass. The same attempt without a `Referer` header returned HTTP 403 `PERMISSION_DENIED`, reason `ACCESS_DENIED`: the key restriction refuses it before Firebase checks sign-up. Pass.

**Run:** 2026-12-22 by Prachi Saibewar.

#### A11: forced token refresh

The sign-in token lasts about an hour, then Firebase renews it in the background through the Token Service API (`securetoken.googleapis.com`). This check confirms the key restriction allows that renewal without waiting an hour. No code changes: it marks the stored token as expired, and on reload the Firebase SDK renews it.

1. Sign in with a reviewer account and open `/flight`.
2. DevTools → Network: tick **Preserve log**, type `token` in the filter.
3. DevTools → Console, paste (Chrome may ask you to type `allow pasting` first). It changes only the stored expiry time and prints nothing:

   ```js
   const k = Object.keys(sessionStorage).find((key) => key.startsWith('firebase:authUser:'));
   const u = JSON.parse(sessionStorage.getItem(k));
   u.stsTokenManager.expirationTime = 0;
   sessionStorage.setItem(k, JSON.stringify(u));
   location.reload();
   ```

4. **Expected:** a `POST` to `securetoken.googleapis.com/v1/token` with status **200**, then `accounts:lookup` with status 200; the page stays on `/flight` with Sign out visible.
5. Confirm the new expiry, in the Console (prints minutes only): `Math.round((JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find((key) => key.startsWith('firebase:authUser:')))).stsTokenManager.expirationTime - Date.now()) / 60000)`. **Expected:** about 60.

A failure looks like status 403 on the token request (`API_KEY_HTTP_REFERRER_BLOCKED` or `API_KEY_SERVICE_BLOCKED`) and the sign-in screen. Record status codes only: the token request's response holds the new sign-in tokens, so do not copy, screenshot or share its body.

## Manual acceptance: flight form (Issue 4)

Run on the UAT preview after signing in. A row is marked passed only after it has actually been performed and confirmed.

| #   | Check                  | Steps                                                                                                                                         | Expected                                                                                                                                     | Result                                                                 |
| --- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| B1  | Form behavior          | Continue empty; correct fields one by one; enter a past date and 11+ people; review; Edit details; type past 900 and 1,000 comment characters | Errors clear as fields are fixed; warnings never block; review shows the values to be sent; entries kept after Edit; comments limit enforced | Pass (Chrome, rounds 1 and 2)                                          |
| B2  | Keyboard only          | Tab through the whole form, Continue empty, follow a summary link, complete it, Continue, Edit details                                        | Visible focus everywhere; summary then field focus; review heading, then form heading after Edit                                             | Pass: see Issue 6 (D5)                                                 |
| B3  | Mobile layout          | Signed in, at a phone width. Open "Where to find these details"                                                                               | Header on one line with Sign out unwrapped; guide collapsed before the first field; arrival time hint and comma-formatted counts shown       | Pass at 430 px (Chrome, round 2)                                       |
| B3a | Narrowest widths, zoom | 320 px and 375 px wide; desktop at 200 % zoom                                                                                                 | No horizontal scrolling; nothing cut off                                                                                                     | Pass: see Issue 6 (D7)                                                 |
| B4  | iOS Safari pickers     | On a real iPhone: date and time pickers; a past date; a half-filled date if the picker allows it                                              | Values appear on review unchanged; a past date only warns; record what a half-filled date shows                                              | Partial: see Issue 6 (D8); past date and half-filled date not recorded |
| B5  | Screen reader          | VoiceOver (iOS) and a desktop screen reader: field hints, an error, a warning, the guide, the review heading                                  | Hint, error and warning are read with the field; the guide expands and is read; "Check your details" is announced                            | Pass: see Issue 6 (D6)                                                 |
| B6  | Desktop layout         | Window at 1024 px and wider                                                                                                                   | Paired fields side by side with inputs aligned; help panel on the right; review buttons side by side                                         | Pass (Chrome, round 2)                                                 |

**Round 1:** 2026-12-22 by Prachi Saibewar, Chrome, UAT preview version `894747f444c6e6ac`. B1 passed. Five mobile findings were raised:

- Sign out wrapped on a narrow screen.
- The narrow-screen header was tall.
- The help guide was only reachable at the end of the mobile form.
- Character counts had no thousands separator.
- The arrival time hint did not say "scheduled".

Kept as designed: past dates stay selectable and only show a warning.

**Round 2:** 2026-12-22 by Prachi Saibewar, Chrome, UAT preview version `83ad4fd58cc9c73b`. All five findings were verified fixed: mobile header, Sign out alignment, the expandable booking guide, responsive layout, the arrival time instructions and character formatting. B1, B3 (at 430 px) and B6 passed. Widths below 430 px and 200 % zoom were not recorded (B3a).

Carried into Issue 6 (accessibility pass): B2 keyboard only, B4 real iOS Safari, B5 screen reader, and B3a narrowest widths and zoom.

## Manual acceptance: submission (Issue 5)

Run on the UAT preview (mock mode). **Sign in first, then add `?mock=<name>` to `/flight`**: the sign-in redirect drops query parameters. Nothing is sent to the assessment API. A row is marked passed only after it has actually been performed and confirmed.

Request counts (one request per Confirm and send, none while offline or already sending, no automatic retry) are verified by the automated tests with `HttpTestingController`. The mock answers inside the page, so the browser's Network panel cannot show them; the manual rows below verify what the guest sees.

| #   | Check                           | Steps                                                                                                       | Expected                                                                                                                                                                                                      | Result                                                                                                                             |
| --- | ------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Demo banner                     | Open the preview                                                                                            | "Demo mode: nothing you submit is sent." under the header                                                                                                                                                     | Pass (round 1, screenshot)                                                                                                         |
| C2  | Success                         | Complete the form, review, Confirm and send                                                                 | "Submitting…" for about 1.5 s with Sign out disabled; then "You're all set" with the key rows (comments when entered) and the pickup note                                                                     | Pass (round 1: success screen; round 2: Sign out disabled while sending)                                                           |
| C3  | Copy flight summary             | On the success screen, Copy flight summary, paste into a note                                               | The pasted text matches the details shown; "Flight summary copied."                                                                                                                                           | Pass (round 1: "Flight summary copied." shown; pasted contents verified)                                                           |
| C4  | Already submitted               | After C2, reload                                                                                            | "Already submitted" with the time; no form                                                                                                                                                                    | Pass (round 1, screenshot)                                                                                                         |
| C5  | Uncertain                       | `?mock=server`, `?mock=network`, `?mock=malformed`; then `?mock=timeout` (wait 20 s)                        | Uncertain screen with the duplicate-risk line; Review and try again returns to review with the earlier-attempt text and warning; nothing sent until Confirm and send                                          | Pass (round 1: 500, network, malformed, timeout); recheck copy after refinements                                                   |
| C6  | Not accepted, couldn't complete | `?mock=reject`, then `?mock=invalid`                                                                        | The matching screen; Edit details opens the form with every entry kept                                                                                                                                        | Pass (round 1: rejection, 400); recheck copy after refinements                                                                     |
| C7  | Service problem                 | `?mock=refused`                                                                                             | "There's a problem with our service", no steps, no retry                                                                                                                                                      | Pass (round 1: 401); recheck copy after refinements                                                                                |
| C8  | Offline                         | DevTools → Network → Offline, then Confirm and send; go back online, Review and try again, Confirm and send | Offline screen; review again; success once online                                                                                                                                                             | Pass (round 1: offline screen; round 2: recovery after reconnecting)                                                               |
| C9  | Refresh while sending           | `?mock=timeout`, Confirm and send, reload during the wait                                                   | The browser may ask "Leave site?" (best effort; record whether it does). After reload: the uncertain screen with no details; Enter your details again opens an empty form; review shows the duplicate warning | Pass (round 1: refresh protection, duplicate-warning recovery); "Leave site?" checked in round 2, whether it appeared not recorded |
| C10 | Request count                   | Not a manual check: see the note above                                                                      | —                                                                                                                                                                                                             | automated only                                                                                                                     |
| C11 | User isolation (repeats A7)     | After C2, sign out, sign in with account 2, open `/flight`. Check Session storage                           | The form, not "Already submitted"; no `fap.*` keys from account 1                                                                                                                                             | Pass (round 2)                                                                                                                     |
| C12 | Mobile and desktop outcomes     | C2, C5 and C6 at 430 px and at 1024 px or wider                                                             | Steps centred; submitting text aligned with the button; layout matches the mockup screens 6–12 and 15                                                                                                         | Findings raised (round 1); Pass (round 2, after refinements)                                                                       |

**Round 1:** 2026-12-22 by Prachi Saibewar, Chrome on macOS, UAT preview (preview version not recorded). Tested: success, rejection, HTTP 400, 401 and 500, network failure, timeout, malformed response, offline detection, refresh protection and duplicate-warning recovery. Findings, all addressed in the refinement:

- Progress steps were not centred.
- The success screen repeated Sign out below the summary (the header already has it).
- The submitting status was not aligned with the button.
- The success summary left out comments.
- The success screen no longer said that it does not confirm an airport pickup.
- Error copy was too technical in places ("setup problem", "This isn't something you can fix").
- "Try again" did not say that it returns to review, and the retry review did not acknowledge the earlier attempt.
- `?mock=` was lost when the scenario URL was opened before signing in (documented: sign in first).

Not confirmed in round 1: offline recovery (C8), Sign out disabled while sending (C2), the "Leave site?" prompt (C9), user isolation (C11), and keyboard, screen reader and real iOS Safari checks, which join B2, B4 and B5 in Issue 6. The token-missing screen cannot be reached in mock mode; it is covered by unit tests.

**Round 2 (regression):** 2026-12-22 by Prachi Saibewar, Chrome on macOS, build with the round 1 refinements (preview version not recorded). Passed: Sign out disabled while sending (C2), offline recovery (C8), user isolation (C11) and the mobile and desktop outcome layouts (C12). The "Leave site?" prompt (C9) was checked; whether Chrome showed it was not recorded. Not rechecked in round 2: the refined copy on C5, C6 and C7.

## Manual acceptance: guided UX and accessibility (Issue 6)

Run on the UAT preview (mock mode). These include the checks carried over from Issues 4 and 5 (B2, B3a, B4, B5 and the outcome screens). A row is marked passed only after it has actually been performed and confirmed.

| #   | Check                             | Steps                                                                                                                                                                       | Expected                                                                                                                                                                                                                           | Result                                                                                                                    |
| --- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| D1  | Suggestions, desktop              | Chrome and one other desktop browser. Type "del", then "AA", then "air". Pick one with the arrow keys and Enter, and once with the mouse. Type a name that is not listed    | List directly under the field, same width, name and code on one row; "AA" lists only American Airlines; the highlighted row stays in view and scrolls; picking fills in the full name without submitting; an unlisted name is kept | Pass (round 2): the new list, keyboard picking and its layout work; round 1 defects resolved                              |
| D2  | Suggestions, iPhone               | Safari with and without VoiceOver: type "uni" and "air" with the keyboard open, scroll the list, tap a suggestion; repeat with the field low on the screen and in landscape | The list stays above the keyboard and scrolls; tapping fills in the full name; VoiceOver reads the name and code and the number of suggestions; no sideways scrolling                                                              | Pass (round 3): suggestions on iPhone Safari, with and without VoiceOver                                                  |
| D3  | Unlisted airline                  | Type an airline that is not listed and continue                                                                                                                             | Accepted with no warning; review shows it exactly                                                                                                                                                                                  | not run                                                                                                                   |
| D4  | Mismatch warning                  | Airline "Delta", flight number AA1234, leave both fields. Then airline "american"                                                                                           | One warning under both fields and on review; Continue still works. No warning for "american"                                                                                                                                       | Pass (rounds 1 and 2): detection, recovery and the combinations tried; shorter copy and two-field layout confirmed        |
| D5  | Keyboard only (B2 and outcomes)   | Tab through the form, Continue empty, follow a summary link, complete it, Continue, Edit details, Confirm and send; also `?mock=reject` and `?mock=server`                  | Visible focus everywhere; summary then field focus; heading focused on review, form and every outcome screen; nothing needs a mouse                                                                                                | Pass (round 3)                                                                                                            |
| D6  | Screen reader (B5 and outcomes)   | VoiceOver on iOS and on macOS: hints, an error, a warning, the guide, suggestions, the review heading, sending, success and one error outcome                               | Hint, error and warning read with the field; "Sending your details" and the outcome heading announced                                                                                                                              | Pass (round 3): VoiceOver on iOS and macOS                                                                                |
| D7  | Narrow widths and zoom (B3a)      | 320 px and 375 px; desktop at 200 % zoom: form, review, success, uncertain                                                                                                  | No horizontal scrolling; nothing cut off or overlapping                                                                                                                                                                            | Pass (round 3)                                                                                                            |
| D8  | iPhone date and time pickers (B4) | Real iPhone Safari: pick a date and a time; pick a past date; try a half-filled date. Check an empty control before picking                                                 | Values reach review unchanged; a past date only warns; same width as the other fields, no sideways scrolling; an empty control looks empty and is easy to tap                                                                      | Partial (round 2): sizing and empty-control fixes confirmed on iPhone Safari; past date and half-filled date not recorded |
| D9  | First use without help            | Someone who has not seen the app signs in and submits on a phone, using only what is on screen                                                                              | Completes without help; note any hesitation                                                                                                                                                                                        | not run                                                                                                                   |

**Round 1:** 2026-12-22 by Prachi Saibewar, UAT preview version `8becec312e266286`, desktop browser and a real iPhone with Safari. Passed: mismatch detection, warning recovery and the airline and code combinations tried (D4). Findings: the suggestion list works but looks poor (D1); date and time inputs wider than the other fields on iPhone Safari (D8). Not run: D2, D3, D5, D6, D7, D9.

**Round 2:** 2026-12-22 by Prachi Saibewar, UAT preview version `608738eae6e5ef15`, after the Angular Aria combobox, the shorter two-field mismatch warning and the iPhone Safari date and time fixes. Confirmed: the new suggestion list and its keyboard interaction (D1), the mismatch warning layout (D4), and the iPhone Safari date and time fixes (D8). All UI defects from round 1 are resolved. Not run: D2 (suggestions on iPhone, with VoiceOver), D3, D5, D6, D7, D9; in D8, a past date and a half-filled date.

**Round 3:** 2026-12-22 by Prachi Saibewar, UAT preview (version not recorded). Passed: suggestions on iPhone Safari with and without VoiceOver (D2), keyboard only (D5), VoiceOver on iOS and macOS (D6), 320 px, 375 px and 200 % zoom (D7). Still not run: D3, D9; in D8, a past date and a half-filled date.
