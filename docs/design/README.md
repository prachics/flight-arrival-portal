# Design: Flight Arrival Details

Status: **final** (approved). Visual reference: [`mockup.html`](mockup.html). Open it in a browser. It shows 13 mobile screens and 3 desktop screens, using sample data only.

This file is the single source for design rules, response handling and guest-facing copy. When the code and this file disagree, fix one of them deliberately.

## Principles

- **Calm and plain.** Guests may be older or non-technical. Use short sentences, say what to do next, and avoid jargon.
- **Honest outcomes.** Never show success unless it is confirmed. When we don't know, say so.
- **Prevent mistakes, don't block.** Hard validation covers format only. Plausibility checks are soft warnings.
- **Minimal data.** Collect only what the API contract needs. Store no flight details in the browser.

## Branding

- Product name: **Flight Arrival Details**. No client name, logo, slogan, imagery or matching layout anywhere in the app (UI text, `<title>`, meta tags, favicon, URL).
- The green palette is inspired by the client's public website. No fonts, assets or layouts are copied.
- `<meta name="robots" content="noindex">` on the app.
- The sign-in screen only has an **"About this site"** link, which opens: *"This is an independent demo built for a software engineering assessment. It uses sample data only."* The full context is in the root README.

## Sign-in decisions

- **Email and password only, with accounts created in advance.** There is no Google sign-in: sign-up is disabled, so new Google users couldn't get in, and enabling sign-up would let anyone with a Google account in.
- **No self-service password reset.** The reviewer accounts are shared, so one reset would lock out the other reviewers, and their `example.com` addresses can't receive email anyway. The help line points guests to their representative instead.
- **"Checking your sign-in…"** shows while Firebase restores the session (`authStateReady`), so the sign-in screen never flashes for a guest who is already signed in.

## Tokens

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--green-800` | `#1F4D1C` | headings | 9.8:1 on white |
| `--green-700` | `#2A6226` | primary button, current step, icons | 7.3:1 with white text |
| `--green-50` | `#EAF4E8` | success hero, done steps | green-700 text 6.5:1 |
| `--text` | `#1F2937` | body | 13.8:1 on page |
| `--muted` | `#4B5563` | hints | 7.1:1 on page, 7.6:1 on white |
| `--border` | `#6B7280` | inputs, step outlines | 4.8:1 (needs 3:1) |
| `--line` | `#E5E7EB` | decorative dividers only | n/a |
| `--page` | `#FAF8F4` | page background | n/a |
| error | `#B42318` / text `#8F1D14` / bg `#FEF3F2` | errors | 6.6:1 / 8.2:1 |
| warning | `#A15C07` / text `#5C3A00` / bg `#FFF8E6` | soft warnings, uncertain | icon 4.9:1 / text 9.6:1 |
| info | `#2F55A8` / text `#1E3A8A` / bg `#EEF4FF` | offline | icon 6.4:1 / text 9.4:1 |
| focus | `#1D4ED8`, 2 px ring with a 3 px white gap | every focusable element | 6.7:1 |

- **Type:** system font stack only, with no web fonts. Body and labels 17 px, hints 15 px, summary values 18 px, headings 25 px, success heading 28 px.
- **Targets:** inputs 48 px, buttons 52 px, small buttons (Sign out, Show) 44 px.
- **Header on narrow screens:** 56 px tall at 480 px and below; Sign out never wraps; the decorative plane icon is hidden below 360 px so the name stays on one line.
- **Icons:** inline SVG line icons from one sprite, `stroke: currentColor`. No emoji.
- **Motion:** only the submit spinner moves. It stops under `prefers-reduced-motion`.

## Layout rules

- Mobile first. Date and time are **stacked** below 1024 px and side by side at 1024 px and up.
- Desktop: every screen uses the same card centred at about 640 px. The form alone adds a help panel. Review and outcome screens stay one column, with buttons side by side.
- Outcome summaries show the four key rows (airline, flight number, arrival, people). Review shows every field, and a blank comment shows as "Not provided".
- **Progress steps (Flight → Review → Done)** are shown on Form, Errors, Review, Submitting, Uncertain, Not accepted and Offline. They are **hidden** on:
  - Checking your sign-in, and Sign in, because the journey hasn't started.
  - Setup problem, because it is a system state, not a step.
  - Success and Already submitted, so the green check is the first thing seen.

## Accessibility (WCAG 2.2 AA target, not a formal audit)

- Labels and hints are linked with `aria-describedby`.
- On an invalid submit, the error summary receives focus and links to each field.
- Outcome headings receive focus. A polite `aria-live` region announces "Sending your details" and the outcome.
- The password Show control is a real `<button aria-pressed>`.
- Colour is never the only signal: errors and warnings always carry an icon and text.
- On a validation error, the browser tab title starts with "Error: ".
- Manual checks: 320 px width, 200 % zoom, keyboard only, VoiceOver (iOS) and desktop screen reader.

## Form fields

| Field | Hint | Hard rule | Soft warning |
|---|---|---|---|
| Airline | "Not listed? Just type the airline name." (added with the suggestion list, Issue 6) | required, trimmed, ≤ 100 | none |
| Flight number | "Shown on your booking, e.g. AA1234" (example in the hint only; the box starts empty) | required; letters, digits, space, hyphen; ≥ 1 digit; ≤ 10. Trim, upper-case, collapse spaces | unusual pattern; prefix maps to a different airline, codeshare allowed (Issue 6, with the airline list) |
| Arrival date | "The date you land. On an overnight flight, this may be the day after you leave." | required, real date; sent as `YYYY-MM-DD` | in the past; more than 12 months ahead |
| Arrival time | "The scheduled arrival time on your booking, in local time at the airport where you land" | required; sent as `HH:mm` | none |
| Number of people | "Everyone arriving on this flight, including you" (starts empty) | whole number ≥ 1; sent as a number | more than 10 |
| Comments (optional) | "Anything we should know, like an infant, extra luggage or mobility help. Don't include passport numbers, payment details or medical information." | trimmed, ≤ 1000; key omitted if blank | counter shown from 900 characters ("48 characters left") |

- **Assessment assumptions.** The length limits (airline 100, flight number 10, comments 1,000) are technical limits chosen for this assessment to keep requests a sensible size. They are not confirmed business rules. A flight number is normally 3 to 7 characters, so 10 leaves room for spaces and hyphens. Adjust them if the business confirms other limits.
- **Flight number pattern.** The "typical" check allows two-character designators that mix letters and digits (U2, 3U, B6), three-letter codes (AAL), an optional space or hyphen, 1 to 4 digits with leading zeros, and an optional suffix letter. Anything else is a warning, never an error.
- **Number of people.** Only ASCII digits are accepted, with no sign, decimal point, exponent or separators, and the value must be a safe integer (`Number.isSafeInteger`). There is no upper limit; more than 10 is a warning.
- **Dates.** "Past" and "more than a year away" compare against today in the guest's own time zone. The destination time zone is unknown, so both are warnings only.
- **When errors show.** Nothing is validated before the first Continue. After it, an error updates or clears as soon as the guest corrects the field, and the error summary keeps only the remaining errors. A field that becomes invalid shows its error when the guest leaves it, never mid-typing. Warnings appear once the guest leaves the field (and as soon as an error is fixed), and are repeated on the review screen.

## Submission outcomes

One request at a time: submit and Sign out are disabled while it is in flight. No automatic retries. Timeout is 20 s.

| Condition | State | Screen | Entries |
|---|---|---|---|
| `navigator.onLine === false` before sending | offline: nothing sent | 10 | kept |
| Token missing in the build | setup problem: nothing sent | 11 | kept |
| 2xx **and** the verified success body | success | 7 | n/a |
| 2xx **and** the verified rejection body | not accepted | 9 | kept |
| 2xx with any other body | uncertain | 8 | kept |
| 400, 422 | couldn't be submitted | 9 (variant copy) | kept |
| 401, 403 | setup problem: request was sent, token likely refused | 11 (variant copy) | kept |
| 408, 409, 429, any other status, 5xx, network error (status 0), timeout | uncertain | 8 | kept |

- The success and rejection bodies are **expected** to be `true` and `false`. This is not yet verified, and is confirmed in the controlled live check before release. Until then, anything else maps to uncertain, never to success. A body counts only if it parses as the JSON boolean (surrounding whitespace allowed).
- **Conservative until the contract is verified (Issue 8).** A 400/422 does not prove the details were rejected, and a 401/403 does not prove nothing was processed. No outcome that follows a sent request says "nothing was sent" or "nothing was saved".
- If the guest signs out, or a different user signs in, while a request is in flight, the answer is discarded: nothing is saved and no outcome is shown, and the page returns to sign-in.
- Firebase session expiry is handled by the route guard and the auth-state listener before a request is sent. It is never inferred from the API's status code, because the API does not see the Firebase session.

## Refresh and navigation

- While a request is in flight, `beforeunload` asks the browser to show its own "Leave site?" prompt. This is **best effort**: browsers may skip it (no earlier interaction, some mobile browsers, a killed tab). The refresh marker below is the real safeguard.
- sessionStorage key `fap.submission` = `{ uid, status: "in-progress" | "submitted", at: ISO timestamp }`. It holds no flight details.

| Event | Flag |
|---|---|
| About to send (after the offline and token checks) | write `in-progress` |
| success | write `submitted` with the time |
| not accepted, couldn't be submitted, setup problem (401/403), uncertain | keep `in-progress`: the request may have been recorded, so a refresh shows uncertain |
| offline, token missing | unchanged: nothing was sent |
| Sign out, or a different `uid` signed in | remove |

- When the flight page loads:
  - `submitted` → **Already submitted** ("Submitted Tue, Dec 22 at 2:41 PM").
  - `in-progress` → **Uncertain**, never the form, so a refresh doesn't quietly lead to a resubmission. This works only when the browser allows session storage (see below).
- Trade-off: flight details are never stored. After a refresh, the uncertain screen has no summary, and Try again opens an empty form; the guest must complete it and pass review again. An empty review is never shown.
- If storage is blocked or full, the marker is skipped and sending still works; the in-memory state still allows only one request at a time. A malformed or unreadable marker counts as none. **Then a reload shows the empty form again, with no duplicate warning**, and no screen claims otherwise: the app never says a reload is safe, and the uncertain screen states the duplicate risk before the guest can reload.
- **Client-side protection is not idempotency.** The marker, the single in-flight request and the disabled buttons only prevent accidental resubmission in this tab. A new tab, another device, or signing out and back in can send the same details again. Only the server can deduplicate, and the assessment API offers no idempotency key, so none is added.

## Representative contact

- `environment.repContact` (string, default empty).
- When it is empty, the app shows "contact your vacation representative" with **no** placeholder.
- When it is set, the details appear under that sentence on Sign-in failed, Uncertain, Setup problem and Already submitted.
- No phone number or hours are invented.

## Copy deck

Style rules (GOV.UK Design System and NN/g guidance):
- Error messages start from the field label ("Enter …") and match the error summary word for word.
- One message per cause. No "please" in errors or warnings; keep it only when asking the guest to wait or contact someone.
- No codes, no blame ("you entered"), no jargon, and US spelling.

**Checking your sign-in**
- Status: "Checking your sign-in…"

**Sign in**
- Heading: "Welcome! Let us know when you arrive"
- Lead: "Sign in to share your arrival flight details for your upcoming vacation."
- "You'll need:" Your airline and flight number · Your arrival date and time · How many people are traveling
- Under the password field: "Forgot your password? Contact your vacation representative."
- Under the button: "Use the email and password you were given."
- Wrong email or password: "Email or password is incorrect. Check them and try again."
- Too many attempts: "Too many attempts. Please wait a few minutes and try again."
- Empty email: "Enter your email address"
- Email format: "Enter an email address in the correct format, like name@example.com"
- Empty password: "Enter your password"
- No connection: "Can't connect right now. Check your internet connection and try again."
- Anything else: "Something went wrong. Try again in a few minutes."
- Button while signing in: "Signing in…"
- Link: "About this site"

**Form**
- Heading: "Your arrival flight"
- Lead: "Enter the flight that **lands at your vacation destination**. If you have a connection, enter the last flight."
- Button: "Continue"
- Error summary title: "There is a problem"
- Errors:
  - Airline: "Enter the airline" · "Airline must be 100 characters or fewer"
  - Flight number: "Enter your flight number" · "Flight number must only include letters, numbers, spaces and hyphens" · "Flight number must include at least one number" · "Flight number must be 10 characters or fewer"
  - Arrival date: "Enter your arrival date" · "Arrival date must be a real date"
  - Arrival time: "Enter your arrival time"
  - Number of people: "Enter the number of people" · "Number of people must be a whole number, like 2" · "Number of people must be 1 or more"
  - Comments: "Comments must be 1,000 characters or fewer"
  - Counts use comma separators: "48 characters left", "2,000 characters too many".
- Warnings:
  - Past date: "This date is in the past. Check your arrival date."
  - Far-future date: "This date is more than a year away. Check the year."
  - Large group: "That's a large group. Check the number of people on this flight."
  - Unusual pattern: "This doesn't look like a typical flight number, like AA1234. Check your booking."
  - Airline mismatch: "{XX} flight numbers are usually {Airline}, not {entered}. Check that both match your booking. If they do, you can continue."

**Help panel** (side panel at 1024 px and up; below that, a collapsed section before the first field)
- Title: "Where to find this" (side panel) · "Where to find these details" (collapsed section)
- Your airline booking confirmation email or app. · The flight number is the airline code and a number, like AA1234. · Use your **last** flight if you have a connection. · On an overnight flight, use the date you **land**. · Arrival time is the **scheduled** arrival time on your booking, in **local time** at the airport where you land.
- "**Need help?** Contact your vacation representative."

**Review**
- Heading: "Check your details"
- Lead: "Make sure everything matches your booking. Your details are not sent until you select Confirm and send."
- Arrival line: "{Weekday}, {Month} {D}, {YYYY}" / "{h:mm AM/PM} local time"
- Blank comments: "Not provided"
- Buttons: "Confirm and send" · "Edit details"
- Submitting: "Submitting…" · status "Sending your details. Please keep this page open."

- Retry warning on review (after an uncertain outcome, or a refresh while sending): "Your earlier attempt may have been received" · "If you send again, your details may be sent twice. If you're not sure, contact your vacation representative first."

**Outcomes**
- Success: "You're all set" · "We've received your flight details." · "There's nothing else you need to do." · buttons "Copy flight summary" (only while the details are in memory and the browser allows copying) and "Sign out". Copy status: "Flight summary copied." or "Couldn't copy. You can select the details above and copy them instead." (Never mention pickup or transfers.)
- Uncertain: "We couldn't confirm that your details were received." · "Please contact your vacation representative to check before trying again." · "If you try again, your details may be sent twice." · secondary button "Try again", which returns to review
- Not accepted (2xx rejection body): "Your details were not accepted" · "Check them and try again. Everything you entered has been kept. If they're correct, contact your vacation representative." · button "Edit details"
- Couldn't be submitted (400, 422): "Your details couldn't be submitted" · "Something in them wasn't accepted. Everything you entered has been kept. Check your details and try again. If they're correct, contact your vacation representative." · button "Edit details"
- Offline: "You appear to be offline" · "Nothing was sent. Check your internet connection and try again. Everything you entered has been kept." · button "Try again", which returns to review
- Setup problem, token missing: "This page isn't set up correctly" · "Nothing was sent. This isn't something you can fix. Please contact your vacation representative."
- Setup problem, 401/403: "We couldn't complete your submission because of a setup problem." · "This isn't something you can fix. Please contact your vacation representative."
- Already submitted: "Already submitted" · "Submitted {Ddd, Mon D} at {h:mm AM/PM}" · "There's nothing else you need to do. If something is wrong, contact your vacation representative."

**Demo builds** (development and uat only)
- Banner under the header: "Demo mode: nothing you submit is sent."
