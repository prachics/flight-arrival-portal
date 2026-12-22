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
