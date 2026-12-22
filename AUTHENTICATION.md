# Authentication and route access

All API entry points apply `apps/api/src/middlewares/apiAccess.js` before routes or uploaded files are served. Routes are private by default, with an explicit public allowlist for website content and visitor heartbeats.

Guests can read website content (team, articles, services, events, careers, partners, testimonials, social links, public visitor totals, and site images/article documents). Visitor join/leave/heartbeat requests, `POST /api/appointments`, and `POST /api/notify/subscribe` are public. Public form submissions keep their validation and return `Cache-Control: no-store`. Notification signup retains its existing per-IP rate limit and duplicate checks. Unsubscribe links validate their own URL token and do not require a website account. Reading, editing, or deleting appointment records still requires an administrator with Appointments permission. Subscriber lists and deletion require an administrator with Mails permission. CV files remain protected even if their filenames resemble images. Health checks, volunteer submissions, event-subscribe submissions, personal records, and management routes still require authentication. Unauthenticated private requests return HTTP 401 with exactly `{ "error": "Unauthorised" }`.

Candidate registration requires the primary administrator. Anonymous self-registration is disabled. External health monitors must authenticate; the local development startup waits for the TCP port instead of an unauthenticated health response.

Opening `/` displays the landing page without an automatic sign-in modal. Normal website browsing is public. Candidate-only pages and application actions use the existing candidate sign-in modal. Staff use `/admin`. The standalone `/auth` page has been removed; old `/auth` links redirect to `/`. Existing website fetch calls attach the appropriate account's bearer token only to the configured API origin. Failed content requests show a retry message instead of pretending there are no jobs.

Opening JSON API URLs in the browser address bar (or document frames) requires a bearer token and returns `401 {"error":"Unauthorised"}` without one. This is navigation behaviour, not a confidentiality boundary: fetch clients can still read the website's public content. Private endpoints always verify tokens regardless of navigation headers. Native public image/article-document URLs remain usable. JSON read responses vary by Fetch Metadata headers so caches distinguish navigation from website fetching.

`GET /api/auth/session` verifies the bearer token and establishes a Secure (in production), HttpOnly, SameSite=Lax cookie for native images/documents and EventSource streams. The cookie expires with the existing JWT and is accepted only on read-only upload/stream routes. It cannot authenticate ordinary data APIs or form submissions. `DELETE /api/auth/session` clears it on logout. Both session endpoints require a bearer token.

Admin API access checks the current account and its section permissions on each request. Inactive or deleted accounts are rejected. The primary administrator configured by `ADMIN_EMAIL` has access to all modules. Managing administrator accounts requires this primary administrator. General notification feeds contain information from multiple modules and require full access.

Candidate APIs use a separate signing secret and check that the candidate still exists and is not blocked. Application and booking handlers scope records to the authenticated candidate. Candidate pages require a verified session.

CV files under `/api/uploads/resume-*` require a bearer token. Staff need Careers access; candidates need an application that owns the requested CV. Newly uploaded CV filenames include the candidate ID, and application submission validates that ID before accepting a CV path. Existing submitted CVs remain available through authenticated downloads. Pending uploads from before this change must be uploaded again before submission.

Tokens are accepted through the `Authorization: Bearer ...` header. Query-string tokens are accepted only on the two notification EventSource endpoints because native EventSource cannot send that header.

## Production configuration

Set both values in the API environment before deploying:

- `JWT_SECRET`: a unique random secret of at least 32 characters.
- `CANDIDATE_JWT_SECRET`: another unique random secret of at least 32 characters, different from `JWT_SECRET`.

Production startup rejects missing secrets and the former built-in defaults. Development uses temporary random secrets when no values are configured; restarting then requires signing in again. Replacing a configured secret invalidates its existing sessions.

Build the frontend with `npm run build`, deploy the API and frontend together, and restart the API. Ensure any reverse proxy serves CV requests through the API rather than exposing the uploads directory directly.

## Verification

Run `npm test --prefix apps/api`. Tests isolate database access and cover the access policy, declared admin endpoints, section checks, candidate account status, file ownership, authenticated forms, anonymous rejection across all API modules, and secret configuration. `npm run build` verifies the frontend bundle.
