# Design: Flight Arrival Details

Status: **final** (approved). Visual reference: [`mockup.html`](mockup.html). Open it in a browser. It shows 13 mobile screens and 3 desktop screens, using sample data only.

This file is the single source for design rules, response handling and guest-facing copy. When the code and this file disagree, fix one of them deliberately.

## Principles

- **Calm and plain.** Guests may be older or non-technical. Use short sentences, say what to do next, and avoid jargon.
- **Honest outcomes.** Never show success unless it is confirmed. When we don't know, say so.
- **Prevent mistakes, don't block.** Hard validation covers format, plus refusing dates before yesterday. Other plausibility checks are soft warnings.
- **Minimal data.** Collect only what the API contract needs. Store no flight details in the browser.

## Branding

- Product name: **Flight Arrival Details**. No client name, logo, slogan, imagery or matching layout anywhere in the app (UI text, `<title>`, meta tags, favicon, URL).
- The green palette is inspired by the client's public website. No fonts, assets or layouts are copied.
- `<meta name="robots" content="noindex">` on the app.
- The sign-in screen only has an **"About this site"** link, which opens: _"This is an independent demo built for a software engineering assessment. It uses sample data only."_ The full context is in the root README.

## Sign-in decisions

- **Email and password only, with accounts created in advance.** There is no Google sign-in: sign-up is disabled, so new Google users couldn't get in, and enabling sign-up would let anyone with a Google account in.
- **No self-service password reset.** The reviewer accounts are shared, so one reset would lock out the other reviewers, and their `example.com` addresses can't receive email anyway. The help line points guests to their representative instead.
- **"Checking your sign-in…"** shows while Firebase restores the session (`authStateReady`), so the sign-in screen never flashes for a guest who is already signed in.

## Tokens

| Token         | Value                                                     | Use                                 | Contrast                      |
| ------------- | --------------------------------------------------------- | ----------------------------------- | ----------------------------- |
| `--green-800` | `#1F4D1C`                                                 | headings                            | 9.8:1 on white                |
| `--green-700` | `#2A6226`                                                 | primary button, current step, icons | 7.3:1 with white text         |
| `--green-50`  | `#EAF4E8`                                                 | success hero, done steps            | green-700 text 6.5:1          |
| `--green-25`  | `#F3F8F1`                                                 | panels, "all fixed" box             | lighter than green-50         |
| `--text`      | `#1F2937`                                                 | body                                | 13.8:1 on page                |
| `--muted`     | `#4B5563`                                                 | hints                               | 7.1:1 on page, 7.6:1 on white |
| `--border`    | `#6B7280`                                                 | inputs, step outlines               | 4.8:1 (needs 3:1)             |
| `--line`      | `#E5E7EB`                                                 | decorative dividers only            | n/a                           |
| `--card-line` | `#E7E4DC`                                                 | card outline (decoration only)      | n/a                           |
| `--page`      | `#FAF8F4`                                                 | page background                     | n/a                           |
| error         | `#B42318` / text `#8F1D14` / bg `#FEF3F2`                 | errors                              | 6.6:1 / 8.2:1                 |
| warning       | `#A15C07` / text `#5C3A00` / bg `#FFF8E6`                 | soft warnings, uncertain            | icon 4.9:1 / text 9.6:1       |
| info          | `#2F55A8` / text `#1E3A8A` / bg `#EEF4FF`                 | offline                             | icon 6.4:1 / text 9.4:1       |
| focus         | `#1D4ED8`, 2 px ring with a 3 px gap; inputs 3 px at 1 px | every focusable element             | 6.7:1                         |

- **Spacing:** 4, 8, 12, 16, 24, 32, 40 px (`--s1` to `--s7`).
- **Shape:** cards 16 px radius with a 1 px `--card-line` outline and no shadow; panels 12 px; controls 10 px.
- **Type:** system font stack only, with no web fonts. Body 17 px (16 px below 768 px), labels 16 px bold, hints 15 px, summary values 18 px, page headings 34 px (28 px on phones), success heading 28 px.
- **Targets:** inputs and main buttons 50 px (`--ctl-h`); quiet buttons (Sign out) and small buttons 44 px.
- **Alerts:** one family: tinted background, 1 px outline in the tone colour, 4 px left edge. Tones: error, warning, info, ok (green).
- **Width:** content at most 720 px (`--w-flow`); sign-in 500 px (`--w-auth`).
- **Header:** the name, then "Signed in as {email}" in muted text and a quiet Sign out text button. Below 768 px the account line moves to a thin strip of its own under the bar (cut with … if long); Sign out never wraps; the decorative plane icon is hidden below 360 px so the name stays on one line. The email is the guest's own, from their Firebase account; nothing else about them is shown.
- **Progress on phones:** the same list shows only the current step, as "Step 2 of 3" and its name over a progress bar.
- **Icons:** inline SVG line icons from one sprite, `stroke: currentColor`. No emoji.
- **Motion:** only the submit spinner moves. It stops under `prefers-reduced-motion`.

## Layout rules

- Mobile first. Airline and flight number, and date and time, are **stacked** below 768 px and side by side at 768 px and up; label, hint, input and message rows line up across the two columns (CSS subgrid).
- Date and time keep the browser's native pickers. iPhone Safari gives them an intrinsic width and centred text, so there they lose the native box, fill the column like every other input, and show a calendar or clock icon; an empty control shows nothing until a value is picked, so it never looks filled before the form has a value.
- Every screen uses the same 720 px column. The form: progress, heading and lead above the card; the error summary, then a collapsed help card; then the form card in three groups (Flight information, Travelers, Additional comments) and a full-width Review flight details button. Review and outcome screens stay one column.
- Outcome summaries show the four key rows (airline, flight number, arrival, people); Success adds Comments when they were entered. Review shows every field, and a blank comment shows as "Not provided".
- **Progress steps (Flight details → Review → Done)** are centred (at most 420 px wide) and shown on Form, Errors, Review, Sending, Uncertain, Not accepted and Offline. They are **hidden** on:
  - Checking your sign-in, and Sign in, because the journey hasn't started.
  - Service problem, because it is a system state, not a step.
  - Success and Already submitted, so the green check is the first thing seen.

## Accessibility (WCAG 2.2 AA target, not a formal audit)

- Labels and hints are linked with `aria-describedby`.
- On an invalid submit, the error summary receives focus and links to each field.
- When the flight page opens (after sign-in or a reload), its heading receives focus, as on every later step.
- Outcome headings receive focus. A polite `aria-live` region announces "Sending your details" and the outcome.
- The password Show control is a real `<button aria-pressed>` (the eye icon inside the field).
- Colour is never the only signal: errors and warnings always carry an icon and text.
- On a validation error, the browser tab title starts with "Error: ".
- Manual checks: 320 px width, 200 % zoom, keyboard only, VoiceOver (iOS) and desktop screen reader.

## Form fields

| Field                          | Hint                                                                                                                                               | Hard rule                                                                                                                                            | Soft warning                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Airline                        | "Not listed? Type the full airline name." Suggestions from the [airline list](#airline-list); any name is accepted                                 | required, trimmed, ≤ 100                                                                                                                             | none                                                                                                   |
| Flight number                  | "As shown on your booking, like AA1234." (example in the hint only; the box starts empty)                                                          | required; letters, digits, space, hyphen; ≥ 1 digit; ≤ 10. Trim, upper-case, collapse spaces, drop a leading "Flight" label ("Flight 1234" → `1234`) | unusual pattern (under the field). The airline mismatch is one warning for both fields, under the pair |
| Arrival date                   | "The day you land. After an overnight flight, this may be the day after you leave."                                                                | required, real date, not before yesterday; sent as `YYYY-MM-DD`                                                                                      | yesterday; more than 12 months ahead                                                                   |
| Arrival time                   | "The scheduled time, in local time where you land."                                                                                                | required; sent as `HH:mm`                                                                                                                            | none                                                                                                   |
| Number of travelers            | "Include yourself and everyone traveling with you." (starts empty; − and + buttons beside it)                                                      | whole number ≥ 1; sent as a number                                                                                                                   | more than 10                                                                                           |
| Additional comments (optional) | "Anything we should know, like an infant, extra luggage or mobility help. Don't include passport numbers, payment details or medical information." | trimmed, ≤ 1000; key omitted if blank                                                                                                                | counter shown from 900 characters ("48 characters left")                                               |

- **Assessment assumptions.** The length limits (airline 100, flight number 10, comments 1,000) are technical limits chosen for this assessment to keep requests a sensible size. They are not confirmed business rules. A flight number is normally 3 to 7 characters, so 10 leaves room for spaces and hyphens. Adjust them if the business confirms other limits.
- **"Flight" label.** Guests copy "Flight 1234", "Flight number: DL123", "Flight No. 88" or "Flight #UA 9" from a booking. A leading "Flight", "Flight number" or "Flight no." (with an optional "#" or ":") is dropped before validation, so the label never causes a length error; review shows what is sent. "No" counts only with a ".", "#" or ":", because NO is also an airline code. Nothing else is changed, and "Flight" on its own is still refused.
- **Flight number pattern.** The "typical" check allows two-character designators that mix letters and digits (U2, 3U, B6), three-letter codes (AAL), an optional space or hyphen, 1 to 4 digits with leading zeros, and an optional suffix letter. Anything else is a warning, never an error.
- **Number of travelers.** Only ASCII digits are accepted, with no sign, decimal point, exponent or separators, and the value must be a safe integer (`Number.isSafeInteger`). There is no upper limit; more than 10 is a warning.
- **Travelers stepper.** The box is the value that counts and stays editable. "Remove a traveler" (−) and "Add a traveler" (+) change it by one: + on an empty box gives 1; − stops at 1; text that isn't a whole number is left for the guest to fix (both buttons do nothing). There is no maximum until passenger limits are decided. The buttons use `aria-disabled`, not `disabled`, so focus stays on a button that reaches its limit, and the page's live region says the new count ("3 travelers"). A press counts as using the field, so the large-group warning shows at once.
- **Comments box.** Starts at 3 rows and grows with its text (CSS `field-sizing`) up to 260 px; browsers without it let the guest resize it.
- **Dates.** Both checks compare against today in the guest's own time zone, because the destination's time zone is unknown. A date before yesterday is an error (the guest hasn't landed yet); yesterday only warns, since the destination may be a day behind. More than a year away is a warning only.
- **When errors show.** Nothing is validated before the first Review flight details. After it, an error updates or clears as soon as the guest corrects the field, and the error summary keeps only the remaining errors. The space for the summary keeps the height it had after that Continue, so fixing a field never moves the fields below it; the box inside fits its text. Once every listed error is fixed, the box says "Select Review flight details to check them." on one line (green ok style, no error shown), and the spare space is given back at once if the page can scroll up by as much, so the field being fixed stays where it is on screen. Otherwise (the last fix near the top of the page) the space stays blank until the next Continue, which measures it again. The summary is excluded from Chrome's scroll anchoring (`overflow-anchor: none`): otherwise the lines below a fixed error would move up and Chrome would scroll the page after them. A field that becomes invalid shows its error when the guest leaves it, never mid-typing. Warnings appear once the guest leaves the field (and as soon as an error is fixed), and are repeated on the review screen.

## Airline list

- **Suggestions.** The Airline field is an [Angular Aria](https://angular.dev/guide/aria/overview) combobox ([ADR-002](../architecture.md#adr-002-airline-suggestions)). Typing opens a list directly under the input, the same width, with the name on the left and the code on the right; screen readers hear "American Airlines, code AA". Picking a suggestion (arrow keys then Enter, or a click or tap) fills in the full name. Typing is never restricted: an unlisted airline simply shows no list.
- **Order.** The exact two-character code first ("AA" gives only American Airlines), then names or aliases that start with the text ("del", "jal"), then names with a later word that starts with it ("zealand"). Alphabetical within each group. Generic words ("air", "airlines", "airways", "lines") are never matched on their own after the first word, so "airlines" lists nothing.
- **Size.** At most about 5½ rows (264 px), so the cut-off row shows the list scrolls; each row is at least 44 px tall. On a phone the list is shortened to the space above the keyboard, never under 3 rows (the page scrolls to show it). Long names wrap; the list never scrolls sideways.
- **Keys (manual selection).** Nothing is highlighted, announced or picked until the guest presses an arrow key: the first Down or Up highlights the first suggestion, later ones move the highlight (it scrolls into view), Enter picks it. Before an arrow key, Enter only closes the list and keeps the typed text ("am" + Enter stays "am"; it does not become Aeroméxico), and Home, End, Page Up and Page Down move the text cursor. Escape closes the list and keeps the text. Typing again hides the highlight until the next arrow key. While the list is open, Enter never submits the form; with no list open, Enter submits as before. Angular Aria always makes the first option active, so the page handles these keys first (`onAirlineKeydown`).
- **Style.** Existing tokens only: the input keeps its border, error and focus styles; the highlighted row (after an arrow key) uses the green-50 background with a blue bar at the left (a system outline in Windows high-contrast mode); hovering a row shows the background only.
- **Coverage.** 48 carriers in `src/app/flight/airlines.ts`: the main US airlines (including low-cost and leisure carriers), Canada, Mexico, Central and South America, the Caribbean, and the largest European, Middle East and Asia-Pacific airlines that fly to North America. Regional brands (American Eagle, Delta Connection, United Express) fly under their partner's code and are left out on purpose.
- **Provenance.** Compiled by hand for this assessment; no dataset was copied and nothing is fetched at runtime. Every code was looked up one at a time in IATA's public [airline code search](https://www.iata.org/en/publications/directories/code-search/) on **2026-12-22**, and each matched the intended airline. IATA lists legal company names (for example "Delta Air Lines Inc.", "Concesionaria Vuela Compania De Aviacion" for Volaris); the list uses the trading name guests see on their booking. Airline websites were not checked one by one.
- **Flagged codes.**
  - **Spirit Airlines (NK): removed.** IATA's code search returned no airline for NK, and spirit.com did not resolve, so neither the code nor the airline's current status could be confirmed. Guests can still type "Spirit"; it gets no mismatch check. Re-add only after confirming it.
  - **AS, TS, JL: shared codes.** IATA marks a second holder as a "Controlled Duplicate" (Alpha Sky, Kazakhstan; Stratos, Uzbekistan; Jet Linx, a US private-jet operator). These do not overlap with the listed airlines' routes, and the warning says "usually", so the entries stay.
  - **Hawaiian Airlines (HA): may change.** Still listed separately by IATA, but Alaska and Hawaiian are combining; recheck HA and AS before relying on the list long term.
  - **easyJet (U2):** IATA lists U2 for easyJet UK. easyJet's European and Swiss companies have their own codes, but their flights are normally sold as U2.
  - **LATAM (LA)** is listed by IATA under its former name, Lan Airlines; **TAP (TP)** as "TAP Portugal" (an alias here); **SAS (SK)** as "Scandinavian Airlines Systems".
- **Matching for the mismatch warning.** Case, accents, spaces, hyphens, punctuation and a trailing "Airlines", "Airline", "Airways" or "Air" are ignored ("delta airlines" = "Delta Air Lines" = "Delta"); listed aliases cover the rest ("JAL", "TAP Portugal"); a typed code also counts ("AA"). The flight number's code is read only from a two-character designator (letters, or a letter and a digit either way round), with an optional space or hyphen and leading zeros. The warning shows only when both sides are recognised and differ. An unlisted airline, an unlisted code or a three-letter designator (AAL) never warns. It never blocks: codeshare flights legitimately carry a partner's code.

## Submission outcomes

One request at a time: submit and Sign out are disabled while it is in flight. No automatic retries. Timeout is 20 s.

| Condition                                                               | State                                                | Screen            | Entries |
| ----------------------------------------------------------------------- | ---------------------------------------------------- | ----------------- | ------- |
| `navigator.onLine === false` before sending                             | offline: nothing sent                                | 10                | kept    |
| Token missing in the build                                              | service problem: nothing sent                        | 11                | kept    |
| 2xx **and** the verified success body                                   | success                                              | 7                 | n/a     |
| 2xx **and** the verified rejection body                                 | not accepted                                         | 9                 | kept    |
| 2xx with any other body                                                 | uncertain                                            | 8                 | kept    |
| 400, 422                                                                | couldn't complete (possibly received)                | 9 (variant copy)  | kept    |
| 401, 403                                                                | service problem: request was sent, possibly received | 11 (variant copy) | kept    |
| 408, 409, 429, any other status, 5xx, network error (status 0), timeout | uncertain                                            | 8                 | kept    |

- Success is a 2xx with the JSON body `true`, as observed in the live check on 2026-12-23 from a local production-configured build ([testing.md](../testing.md#live-verification-issue-8)). The rejection body is expected to be `false`; it was not provoked live. Anything else maps to uncertain, never to success. A body counts only if it parses as the JSON boolean (surrounding whitespace allowed).
- **Conservative by design.** Only the success answer has been observed. A 400/422 does not prove the details were rejected, and a 401/403 does not prove nothing was processed. No outcome that follows a sent request says "nothing was sent" or "nothing was saved".
- If the guest signs out, or a different user signs in, while a request is in flight, the answer is discarded: nothing is saved and no outcome is shown, and the page returns to sign-in.
- Firebase session expiry is handled by the route guard and the auth-state listener before a request is sent. It is never inferred from the API's status code, because the API does not see the Firebase session.

## Refresh and navigation

- While a request is in flight, `beforeunload` asks the browser to show its own "Leave site?" prompt. This is **best effort**: browsers may skip it (no earlier interaction, some mobile browsers, a killed tab). The refresh marker below is the real safeguard.
- sessionStorage key `fap.submission` = `{ uid, status: "in-progress" | "submitted", at: ISO timestamp }`. It holds no flight details.

| Event                                                                 | Flag                                                                                 |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| About to send (after the offline and token checks)                    | write `in-progress`                                                                  |
| success                                                               | write `submitted` with the time                                                      |
| not accepted, couldn't complete, service problem (401/403), uncertain | keep `in-progress`: the request may have been recorded, so a refresh shows uncertain |
| offline, token missing                                                | unchanged: nothing was sent                                                          |
| Sign out, or a different `uid` signed in                              | remove                                                                               |

- When the flight page loads:
  - `submitted` → **Already submitted** ("Submitted Tue, Dec 22 at 2:41 PM").
  - `in-progress` → **Uncertain**, never the form, so a refresh doesn't quietly lead to a resubmission. This works only when the browser allows session storage (see below).
- **Review has its own address** (`/flight?step=review`, a history entry pushed when review opens), so browser Back and Forward move between the form and review on the same page, with every entry kept:
  - Back from review (or Back to flight details, or a Change button, which go back through history): the form, focus on its heading or on the field asked for.
  - Forward: review again, rebuilt from the current values; if a field is now invalid, the form with its error summary.
  - While sending: Back and Forward change nothing; one request, and its result decides the screen.
  - After success or Already submitted: Back and Forward keep that screen, so nothing can be sent again from history.
  - After not accepted, couldn't complete, uncertain or offline: Back shows the form; Forward shows review, with the earlier-attempt warning where it applies.
  - A reload (or a link) on `?step=review` has nothing to review: the form (or the refresh-marker screen), and the step is dropped from the address.
  - The page sets its own tab titles (the route has none): the router would otherwise reset the title after every Back or Forward.
- Trade-off: flight details are never stored. After a refresh, the uncertain screen has no summary, and Try again opens an empty form; the guest must complete it and pass review again. An empty review is never shown.
- If storage is blocked or full, the marker is skipped and sending still works; the in-memory state still allows only one request at a time. A malformed or unreadable marker counts as none. **Then a reload shows the empty form again, with no duplicate warning**, and no screen claims otherwise: the app never says a reload is safe, and the uncertain screen states the duplicate risk before the guest can reload.
- **The flight page's code downloads on demand** (it is not in the first download). Sign-in starts the download alongside the sign-in request; a restored session downloads it on arrival. If it fails (offline, a flaky network, or a tab left open across a deploy, whose old file no longer exists):
  - Online, the first time: one automatic reload to the same address, which fetches the current files. The sessionStorage key `page-load-reloaded` records it and is removed once the page has loaded. It is not under `fap.`, so sign-out cleanup leaves it alone.
  - Offline, storage blocked (the reload could not be counted), or failing again while that key is set: the **Page didn't load** screen, heading focused, with a manual Reload page button. No automatic reload, so it can never loop.
  - Nothing typed can be lost: the form never appeared. The guest stays signed in (session persistence survives a reload in the same tab).
- **Client-side protection is not idempotency.** The marker, the single in-flight request and the disabled buttons only reduce accidental resubmission in this tab. A new tab, another device, or signing out and back in can send the same details again. Only the server can deduplicate, and the assessment API offers no idempotency key, so none is added.

## Representative contact

- No contact details were provided for this assessment, so the app shows none: no phone number, email address or hours are invented.
- Wherever a guest may need help, the copy says "contact your vacation representative" (sign-in help, the help panel, Uncertain, Not accepted, Couldn't complete, Service problem, Already submitted).
- A configurable contact shown on those screens is a production improvement. It is not implemented.

## Copy deck

Style rules (GOV.UK Design System and NN/g guidance):

- Error messages start from the field label ("Enter …") and match the error summary word for word.
- One message per cause. No "please" in errors or warnings; keep it only when asking the guest to wait or contact someone.
- No codes, no blame ("you entered"), no jargon, and US spelling.

**Checking your sign-in**

- Status: "Checking your sign-in…"

**Sign in**

- Heading: "Share your arrival details"
- Lead: "Sign in to tell us which flight you're arriving on."
- Panel "Have these details ready": Airline and flight number · Arrival date and time · Number of travelers (icons hidden from screen readers). Errors take the panel's place.
- Email placeholder: "name@example.com"
- Password: an eye button inside the field, named "Show password", with `aria-pressed` for its state; Edge's own reveal button is hidden.
- Under Sign in: "Need help signing in?" "Contact your vacation representative." (contact wording pending a business decision)
- Before the fields, also while errors show: "Use the email and password you were given."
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
- Lead: "It takes about a minute. You can check everything before it's sent."
- Groups: "Flight information" (intro: "Enter the flight that **lands at your vacation destination**. If you have a connection, enter the last flight.") · "Travelers" · Additional comments
- Button: "Review flight details" (with an arrow icon, hidden from screen readers)
- Every error fixed: "Select Review flight details to check them."
- Error summary title: "There is a problem"
- Errors:
  - Airline: "Enter the airline" · "Airline must be 100 characters or fewer"
  - Flight number: "Enter your flight number" · "Flight number must only include letters, numbers, spaces and hyphens" · "Flight number must include at least one number" · "Flight number must be 10 characters or fewer"
  - Arrival date: "Enter your arrival date" · "Arrival date must be a real date" · "Arrival date can't be in the past" (before yesterday, in the guest's local date; yesterday is allowed because the destination may be a day behind, and gets the past-date warning)
  - Arrival time: "Enter your arrival time"
  - Number of travelers: "Enter the number of travelers" · "Number of travelers must be a whole number, like 2" · "Number of travelers must be 1 or more"
  - Comments: "Comments must be 1,000 characters or fewer"
  - Counts use comma separators: "48 characters left", "2,000 characters too many".
- Warnings:
  - Past date: "This date is in the past. Check your arrival date."
  - Far-future date: "This date is more than a year away. Check the year."
  - Large group: "That's a large group. Check the number of travelers on this flight."
  - Unusual pattern: "This doesn't look like a typical flight number, like AA1234. Check your booking." With a listed airline typed by its name or an alias (never a code: "am" could be Aeroméxico or the start of "American") and a number only (1–4 digits), it adds a "Use DL1234" button that fills in the code; nothing changes until the guest presses it.
- Airline name: a listed airline typed by its name or an alias ("delta", "Delta Airlines") is sent, and shown on review and in the form, by its listed name ("Delta Air Lines"). Codes and unlisted names are sent as typed.
  - Airline mismatch (one warning under both fields, full width on desktop): "Check your airline and flight number. {XX} usually belongs to {Airline}. If your booking shows both, you can continue."

**Help card** (collapsed, above the form card on every screen size)

- Title: "Need help finding your flight details?"
- "Look in your airline's booking confirmation email or app." · "Still stuck? Contact your vacation representative."
- Where to find the details only. Each rule is stated once, beside what it is about: the last flight of a connection in the group intro, overnight flights in the date hint, scheduled local time in the time hint, the AA1234 example in the flight number hint.

**Sign-out confirmation** (native `<dialog>` opened with `showModal()`: focus stays inside, Escape closes, the page behind is inert)

- Shown only while the flight page has entries: anything typed on the form, or the review screen. Otherwise, and on every outcome screen, Sign out acts at once.
- "Sign out?" · "You're signed in as {email}. The flight details you've entered on this page will be cleared." (the second sentence depends on the pending draft decision)
- Buttons: "Stay signed in" (primary, focused first; top on phones, right on wide screens) · "Sign out" (secondary). Closing returns focus to the header's Sign out.

**Review**

- Heading: "Review your flight details"
- Lead: "Check that these details match your booking. Nothing is sent until you select Confirm and send."
- Rows, no icons: Airline · Flight number · Arrival date "{Weekday}, {Month} {D}, {YYYY}" · Arrival time "{h:mm AM/PM} local time" · Travelers "1 person" / "{n} people" · Comments (blank: "Not provided")
- Each row: a "Change" button, named for screen readers "Change airline" and so on; it returns to the form with every entry kept and focus in that field. Each warning appears once, under its row; the airline mismatch under Flight number.
- Buttons: "Confirm and send" (full width) · "Back to flight details" (text button under it)
- Sending: "Sending…" · status "Sending your details. Please keep this page open." under the button. The Change buttons and Back to flight details are hidden, and the header's Sign out is disabled.
- Retry review (after any sent attempt without a confirmed success: uncertain, not accepted, couldn't complete, or a refresh while sending; not after offline):
  - Lead: "You've already tried to send your details once. Check them again before you send them."
  - Warning: "Your earlier attempt may have been received" · "If you send again, your details may be sent twice. If you're not sure, contact your vacation representative first."

**Outcomes**

Tone: short, calm and actionable, for guests who are not technical. No status codes, no technical terms ("setup", "token", "error 400") and no phrases that make the guest feel at fault or powerless.

- Success: "Flight details received" (demo builds repeat the banner, "Demo mode: nothing you submit is sent.", taken from the build settings so production holds no demo text) · "There's nothing else you need to do. If your plans change, contact your vacation representative." · button "Copy flight summary" (only while the details are in memory and the browser allows copying). Copy status: "Flight summary copied." or "Couldn't copy. You can select the details above and copy them instead." Sign out stays in the header only. Never promise pickup or transfers.
- Uncertain: "We couldn't confirm that your details were received." · "Contact your vacation representative to check before trying again." · "If you try again, your details may be sent twice." · secondary button "Review and try again" (returns to review). After a refresh there is nothing to review, so the button reads "Enter your details again" and opens the form.
- Not accepted (2xx rejection body): "Your details were not accepted" · "Check your details and try again. If they look right, contact your vacation representative." · button "Edit details"
- Couldn't complete (400, 422; treated as possibly received, since the API's error answers are undocumented): "We couldn't complete your submission" · "Check your details, then try again. They may already have been received, so if they look right, contact your vacation representative before sending them again." · button "Edit details"
- Offline: "You appear to be offline" · "Nothing was sent. Check your internet connection, then try again." · button "Review and try again" (returns to review)
- Service problem, token missing (nothing sent): "Submissions aren't available right now" · "This is a problem on our side, and nothing was sent. Contact your vacation representative and share the details below." · the details and "Copy flight summary"
- Service problem, 401/403 (the request was sent): "There's a problem with our service" · "This isn't caused by anything you entered. Contact your vacation representative and share the details below, so they can check whether they were received." · the details and "Copy flight summary"
- Already submitted: "Already submitted" · "Submitted {Ddd, Mon D} at {h:mm AM/PM}" · "There's nothing else you need to do. If your plans change, contact your vacation representative." · button "Sign out"
- Page didn't load (the flight page's code failed to download; see Refresh and navigation): "This page didn't finish loading" · "Check your internet connection, then reload the page. You'll stay signed in." · button "Reload page". Tab title "Page didn't load – Flight Arrival Details". No progress steps.

**Demo builds** (development and uat only)

- Banner under the header: "Demo mode: nothing you submit is sent."
