# Security

## Authentication and API access

Firebase Authentication controls access to the flight form. Sign-up is disabled, and the Firebase browser API key has website and API restrictions.

The assessment API is called directly from the browser. Its token is excluded from Git but is visible in the deployed JavaScript bundle. Requests contain no Firebase credential or reservation identifier, and the API's authorization rules are not documented.

Direct browser-to-API integration keeps the architecture proportionate to the assessment without introducing additional backend infrastructure. This approach assumes the challenge token is intended for client-side use; CORS compatibility does not establish credential confidentiality. If the token must remain confidential, a server-side integration layer is required.

## Data and duplicate submissions

Flight details remain in page memory. Session storage holds the authentication session and a submission marker without flight details.

The application prevents concurrent submissions and does not automatically retry requests. Duplicate protection is best effort and limited to the browser tab; it does not guarantee server-side idempotency.

## Environment isolation

Development and sandbox builds use mock responses. Browser tests use the Firebase Auth Emulator and block external requests. CI checks that the production bundle contains no mock or test configuration.

## Security controls

Firebase Hosting provides HTTPS, anti-framing protection, content-type protection, referrer restrictions and a permissions policy. The current Content Security Policy covers framing only.

The dependency audit on December 23, 2026 reported no known vulnerabilities in production dependencies and 13 moderate advisories in development dependencies.

## Production improvements

For a customer-facing deployment, I would move the API integration behind an authenticated server function with secure credential storage, reservation-level authorization, server-side validation and duplicate protection. I would also introduce reservation-bound authentication and a full Content Security Policy.
