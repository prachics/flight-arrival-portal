# Testing

## Automated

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

| Behavior                                                                                                                                                                                                                                  | Test                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Every hard rule and its exact message, with boundaries (100/101, 10/11, 1000/1001 characters; Feb 29 in leap and non-leap years; 0 and 1)                                                                                                 | `flight-rules.spec.ts`   |
| Flight numbers: alphanumeric designators (U2, 3U, B6), three-letter codes, leading zeros, spaces and hyphens are valid; normalization                                                                                                     | `flight-rules.spec.ts`   |
| Number of people: decimals, signs, exponents, hex, separators, full-width digits and unsafe integers (2^53) are rejected                                                                                                                  | `flight-rules.spec.ts`   |
| Warnings (past date, more than 12 months ahead, more than 10 people, unusual flight number) with boundaries; never shown over an error                                                                                                    | `flight-rules.spec.ts`   |
| Payload: exactly five keys without comments, six with; `numOfGuests` is a number; blank comments omitted; no `Date` objects                                                                                                               | `flight-payload.spec.ts` |
| Dates do not shift: payload, review date and "today" checked in UTC, America/New_York (UTC-5) and Pacific/Kiritimati (UTC+14)                                                                                                             | `flight-payload.spec.ts` |
| Empty Continue: error summary in field order, focused, `Error:` title; links focus the field; hints and errors linked by `aria-describedby`                                                                                               | `flight-page.spec.ts`    |
| No validation before the first Continue; afterwards errors clear or update as the guest corrects them, new errors wait until the field is left, a fixed field shows its warning, and the summary and `Error:` title go when all are fixed |
| Warnings appear after leaving the field, do not block Continue and are repeated on review                                                                                                                                                 | `flight-page.spec.ts`    |
| Review shows the normalized values that will be sent, with the weekday and "Not provided"; its heading takes focus                                                                                                                        | `flight-page.spec.ts`    |
| Edit details keeps every entry exactly as typed and focuses the form heading; invalid values never reach review                                                                                                                           | `flight-page.spec.ts`    |
| Comments counter from 900 characters, including "too many", with comma separators ("2,000 characters too many")                                                                                                                           | `flight-page.spec.ts`    |
| Narrow-screen guide: collapsed, before the first field, same content as the side panel; scheduled-time hint; past dates selectable (no `min`/`max`) and only warned                                                                       | `flight-page.spec.ts`    |

### Submission and outcomes (Issue 5)

| Behavior                                                                                                                                                                                                                                                                                                           | Test                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Exact contract URL; POST; `Content-Type: application/json` plus exactly the `token` and `candidate` headers; body of five keys, six with comments; response read as text                                                                                                                                           | `flight-submission.spec.ts`                                 |
| Classification: only a 2xx JSON `true` is success; `false` is not accepted; `"true"`, `1`, `{}`, empty, HTML, 204 and 3xx are uncertain; 400/422 couldn't be submitted; 401/403 setup problem; 404, 408, 409, 429, 5xx, network error and 20-second timeout are uncertain                                          | `flight-submission.spec.ts`                                 |
| Nothing is sent when offline or when the build has no token; a second submit while one is in flight sends nothing; no automatic retry                                                                                                                                                                              | `flight-submission.spec.ts`, `flight-page-outcomes.spec.ts` |
| Blocked or full storage: a reload after success shows the form, never a false "Already submitted"; the uncertain screen still states the duplicate risk                                                                                                                                                            | `flight-page-outcomes.spec.ts`                              |
| Refresh marker: `in-progress` while sending, `submitted` after success, kept `in-progress` after every other sent outcome, untouched when nothing was sent; no flight details stored; other users' and malformed markers ignored; blocked or full storage does not stop sending or sign-out                        | `flight-submission.spec.ts`, `user-data.spec.ts`            |
| Signing out or a user change while sending discards the answer, saves nothing, shows no outcome and returns to sign-in                                                                                                                                                                                             | `flight-submission.spec.ts`, `flight-page-outcomes.spec.ts` |
| Mock builds fail closed: same-origin mock URL and placeholder token in development and uat; the interceptor answers every challenge URL (including the real one) and never forwards it; an unknown `?mock=` name is never a success                                                                                | `flight-submission.spec.ts`, `mock-api.interceptor.spec.ts` |
| Every outcome screen: heading focused and announced, tab title, steps shown or hidden as designed, entries kept, no "nothing was sent" after a sent request, no status codes in copy                                                                                                                               | `flight-page-outcomes.spec.ts`                              |
| Submitting: same button shows "Submitting…" with `aria-disabled`, Edit details hidden, status announced; Sign out disabled; best-effort `beforeunload` only while sending                                                                                                                                          | `flight-page-outcomes.spec.ts`, `app.spec.ts`               |
| Uncertain and offline Try again return to review (uncertain adds the duplicate warning). Full refresh flow: reload while sending → uncertain → Try again opens an empty form (never an empty review) → re-entered details reach review with the duplicate warning, which survives Edit details and a second reload | `flight-page-outcomes.spec.ts`                              |
| Already submitted after a refresh, with the time; Copy flight summary copies the submitted details and reports failure                                                                                                                                                                                             | `flight-page-outcomes.spec.ts`                              |
| Demo banner in mock builds; the production bundle has the real endpoint and no mock code or banner (CI step)                                                                                                                                                                                                       | `app.spec.ts`, `ci.yml`                                     |

Unit tests cannot prove real browser storage behavior or Firebase project settings. Those are covered by the manual checks below.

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

A9(b) sign-up attempt. It contacts Firebase only, never the assessment API. `<apiKey>` is the public value in `src/app/auth/firebase-config.ts`:

```bash
curl -s -X POST "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=<apiKey>" \
  -H "Content-Type: application/json" \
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

Long-term caching of hashed JS and CSS files is not checked yet (Issue 7).

### Retest after API key restrictions (Issue 7)

Repeat A1, A2, A4 and A9 on every environment that uses the key: localhost, the UAT preview and production. After the restriction, A9(b) from the command line is expected to be refused for the referrer as well.

## Manual acceptance: flight form (Issue 4)

Run on the UAT preview after signing in. A row is marked passed only after it has actually been performed and confirmed.

| #   | Check                  | Steps                                                                                                                                         | Expected                                                                                                                                     | Result                                                     |
| --- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| B1  | Form behavior          | Continue empty; correct fields one by one; enter a past date and 11+ people; review; Edit details; type past 900 and 1,000 comment characters | Errors clear as fields are fixed; warnings never block; review shows the values to be sent; entries kept after Edit; comments limit enforced | Pass (Chrome, rounds 1 and 2)                              |
| B2  | Keyboard only          | Tab through the whole form, Continue empty, follow a summary link, complete it, Continue, Edit details                                        | Visible focus everywhere; summary then field focus; review heading, then form heading after Edit                                             | not run: moved to Issue 6                                  |
| B3  | Mobile layout          | Signed in, at a phone width. Open "Where to find these details"                                                                               | Header on one line with Sign out unwrapped; guide collapsed before the first field; arrival time hint and comma-formatted counts shown       | Pass at 430 px (Chrome, round 2)                           |
| B3a | Narrowest widths, zoom | 320 px and 375 px wide; desktop at 200 % zoom                                                                                                 | No horizontal scrolling; nothing cut off                                                                                                     | not confirmed (320 px, 375 px and 200 % zoom not recorded) |
| B4  | iOS Safari pickers     | On a real iPhone: date and time pickers; a past date; a half-filled date if the picker allows it                                              | Values appear on review unchanged; a past date only warns; record what a half-filled date shows                                              | not run: moved to Issue 6                                  |
| B5  | Screen reader          | VoiceOver (iOS) and a desktop screen reader: field hints, an error, a warning, the guide, the review heading                                  | Hint, error and warning are read with the field; the guide expands and is read; "Check your details" is announced                            | not run: moved to Issue 6                                  |
| B6  | Desktop layout         | Window at 1024 px and wider                                                                                                                   | Paired fields side by side with inputs aligned; help panel on the right; review buttons side by side                                         | Pass (Chrome, round 2)                                     |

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

Run on the UAT preview (mock mode) after signing in. Add `?mock=<name>` to `/flight` to choose the answer. Nothing is sent to the assessment API. A row is marked passed only after it has actually been performed.

| #   | Check                               | Steps                                                                                | Expected                                                                                                                                                   | Result  |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| C1  | Demo banner                         | Open the preview                                                                     | "Demo mode: nothing you submit is sent." under the header                                                                                                  | not run |
| C2  | Success                             | Complete the form, review, Confirm and send                                          | "Submitting…" for about 1.5 s with Sign out disabled; then "You're all set" with the four key rows                                                         | not run |
| C3  | Copy flight summary                 | On the success screen, Copy flight summary, paste into a note                        | The details as shown; "Flight summary copied."                                                                                                             | not run |
| C4  | Already submitted                   | After C2, reload                                                                     | "Already submitted" with the time; no form                                                                                                                 | not run |
| C5  | Uncertain                           | `?mock=server`, `?mock=network`, `?mock=malformed`; then `?mock=timeout` (wait 20 s) | Uncertain screen with the duplicate-risk line; Try again returns to review with the warning; nothing sent until Confirm and send                           | not run |
| C6  | Not accepted, couldn't be submitted | `?mock=reject`, then `?mock=invalid`                                                 | The matching screen; Edit details opens the form with every entry kept                                                                                     | not run |
| C7  | Setup problem                       | `?mock=refused`                                                                      | Setup problem screen with no steps and no retry                                                                                                            | not run |
| C8  | Offline                             | DevTools → Network → Offline, then Confirm and send                                  | Offline screen; Try again returns to review; online again, Confirm and send succeeds                                                                       | not run |
| C9  | Refresh while sending               | `?mock=timeout`, Confirm and send, reload during the wait                            | The browser may ask "Leave site?" (best effort; record whether it does). After reload: the uncertain screen with no details; Try again opens an empty form | not run |
| C10 | Network panel                       | DevTools → Network (Fetch/XHR) during C2 and C5                                      | No submission request at all: the mock answers inside the page. Nothing to `cloudfunctions.net`                                                            | not run |
| C11 | User isolation (repeats A7)         | After C2, sign out, sign in with account 2, open `/flight`. Check Session storage    | The form, not "Already submitted"; no `fap.*` keys from account 1                                                                                          | not run |
| C12 | Mobile and desktop outcomes         | C2, C5 and C6 at 430 px and at 1024 px or wider                                      | Layout matches the mockup screens 6–12 and 15                                                                                                              | not run |

Keyboard-only, screen reader and real iOS Safari checks of these screens join B2, B4 and B5 in Issue 6. The token-missing screen cannot be reached in mock mode; it is covered by unit tests.
