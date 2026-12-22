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
| Comments counter from 900 characters, including "too many"                                                                                                                                                                                | `flight-page.spec.ts`    |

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

Run on the UAT preview after signing in. A row is marked passed only after it has actually been performed.

| #   | Check                 | Steps                                                                                         | Expected                                                                                             | Result  |
| --- | --------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------- |
| B1  | Keyboard only         | Tab through the form, Continue empty, follow a summary link, complete it, Edit details        | Visible focus everywhere; summary then field focus; review heading, then form heading after Edit     | not run |
| B2  | 320 px and 200 % zoom | Narrow window to 320 px; then desktop at 200 % zoom                                           | No horizontal scrolling; nothing cut off; help panel below the form                                  | not run |
| B3  | iOS Safari pickers    | Use the date and time pickers; also leave the date half filled if the picker allows it        | Values appear on review unchanged; record what a half-filled date shows                              | not run |
| B4  | Screen reader         | VoiceOver (iOS) and a desktop screen reader: field hints, an error, a warning, review heading | Hint, error and warning are read with the field; "Check your details" is announced                   | not run |
| B5  | Desktop layout        | Window at 1024 px and wider                                                                   | Paired fields side by side with inputs aligned; help panel on the right; review buttons side by side | not run |
