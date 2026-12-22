# API reference

Extracted from local `apps/api/src/server.js` registrations; live deployment has not been verified.

182 unique method/path registrations, including static upload patterns.

Base path: `/api`. Website content reads and visitor heartbeats are public so the landing page loads without sign-in. Private requests require `Authorization: Bearer <token>` and return HTTP 401 with `{"error":"Unauthorised"}` when unauthenticated. Insufficient permission returns HTTP 403. Replace colon parameters with actual values.

## adminUsers.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/me` | Administrator + section permission |
| GET | `/api/admin/system-sections` | Administrator + section permission |
| GET | `/api/admin/system-users` | Primary administrator |
| POST | `/api/admin/system-users` | Primary administrator |
| DELETE | `/api/admin/system-users/:id` | Primary administrator |
| PUT | `/api/admin/system-users/:id` | Primary administrator |
| PATCH | `/api/admin/system-users/:id/status` | Primary administrator |

## applications.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/applications` | Administrator + section permission |
| PUT | `/api/admin/applications/:id` | Administrator + section permission |
| PATCH | `/api/admin/applications/:id/internal-remarks` | Administrator + section permission |
| PATCH | `/api/admin/applications/:id/meeting-link` | Administrator + section permission |
| GET | `/api/admin/applications/:id/qa` | Administrator + section permission |
| POST | `/api/admin/applications/:id/questions` | Administrator + section permission |
| POST | `/api/admin/applications/:id/request-reschedule` | Administrator + section permission |
| POST | `/api/admin/applications/:id/resend-confirmation` | Administrator + section permission |
| POST | `/api/admin/applications/:id/schedule-interview` | Administrator + section permission |
| PATCH | `/api/admin/applications/:id/status` | Administrator + section permission |
| POST | `/api/admin/mcq/generate/:appId` | Administrator + section permission |
| POST | `/api/admin/mcq/invite/:appId` | Administrator + section permission |
| PATCH | `/api/admin/mcq/override/:appId` | Administrator + section permission |
| POST | `/api/admin/mcq/report/:appId/email` | Administrator + section permission |
| GET | `/api/admin/mcq/session/:appId` | Administrator + section permission |
| PATCH | `/api/admin/mcq/sessions/:sessionId/void` | Administrator + section permission |
| GET | `/api/admin/notifications/stream` | Administrator with full access |
| POST | `/api/applications` | Candidate |
| GET | `/api/applications/check/:jobId` | Candidate |
| POST | `/api/applications/upload` | Candidate |
| GET | `/api/candidate/applications` | Candidate |
| GET | `/api/candidate/notifications/stream` | Candidate |
| POST | `/api/jobs/:jobId/apply` | Candidate |

## appointment.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/appointments` | Administrator + section permission |
| POST | `/api/appointments` | Public booking submission; reading or modifying bookings remains admin-only |
| DELETE | `/api/appointments/:id` | Administrator + section permission |
| GET | `/api/appointments/:id` | Administrator + section permission |
| PUT | `/api/appointments/:id` | Administrator + section permission |

## articleLanguageRoutes.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/articles/:articleId/languages` | Administrator + section permission |
| PUT | `/api/admin/articles/:articleId/languages/:languageId` | Administrator + section permission |
| POST | `/api/admin/articles/:articleId/translate/:langCode` | Administrator + section permission |
| POST | `/api/admin/documents` | Administrator + section permission |
| GET | `/api/admin/languages` | Administrator + section permission |

## articles.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/articles` | Administrator + section permission |
| POST | `/api/admin/articles` | Administrator + section permission |
| DELETE | `/api/admin/articles/:id` | Administrator + section permission |
| PUT | `/api/admin/articles/:id` | Administrator + section permission |
| GET | `/api/articles` | Public website content; CV files excluded |
| GET | `/api/articles/by-slug/:slug` | Public website content; CV files excluded |

## auth.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/auth/session` | Authenticated administrator or candidate; verifies session and enables native media |
| DELETE | `/api/auth/session` | Authenticated administrator or candidate; clears native media session |
| POST | `/api/admin/login` | Credentials; no existing token |
| GET | `/api/auth/logout` | Authenticated administrator or candidate |

## candidates.js

| Method | Endpoint | Authentication |
|---|---|---|
| POST | `/api/candidate/applications/:id/book-interview` | Candidate |
| POST | `/api/candidate/applications/:id/request-interview-time` | Candidate |
| GET | `/api/candidate/interview-availability` | Candidate |
| POST | `/api/candidate/login` | Credentials; no existing token |
| POST | `/api/candidate/logout` | Candidate |
| GET | `/api/candidate/me` | Candidate |
| POST | `/api/candidate/register` | Primary administrator |
| POST | `/api/candidate/send-mobile-otp` | Candidate |
| POST | `/api/candidate/verify-mobile-otp` | Candidate |
| GET | `/api/profile` | Candidate |

## counsellingLanguageRoutes.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/counselling-sub-types/:id/languages` | Administrator + section permission |
| PUT | `/api/admin/counselling-sub-types/:id/languages/:languageId` | Administrator + section permission |
| POST | `/api/admin/counselling-sub-types/:id/translate/:langCode` | Administrator + section permission |
| GET | `/api/admin/counselling-types/:id/languages` | Administrator + section permission |
| PUT | `/api/admin/counselling-types/:id/languages/:languageId` | Administrator + section permission |
| POST | `/api/admin/counselling-types/:id/translate/:langCode` | Administrator + section permission |

## counsellingTypes.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/counselling-types` | Public website content; CV files excluded |
| DELETE | `/api/counselling-types/:id` | Administrator + section permission |
| PUT | `/api/counselling-types/:id` | Administrator + section permission |
| POST | `/api/counselling-types/create` | Administrator + section permission |
| GET | `/api/counselling-types/sub/:id` | Public website content; CV files excluded |

## emailRecipients.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/settings/emails` | Administrator + section permission |
| POST | `/api/admin/settings/emails` | Administrator + section permission |
| DELETE | `/api/admin/settings/emails/:id` | Administrator + section permission |
| PATCH | `/api/admin/settings/emails/:id` | Administrator + section permission |

## eventJobLanguageRoutes.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/categories/:id/languages` | Administrator + section permission |
| PUT | `/api/admin/categories/:id/languages/:languageId` | Administrator + section permission |
| POST | `/api/admin/categories/:id/translate/:langCode` | Administrator + section permission |
| GET | `/api/admin/events/:id/languages` | Administrator + section permission |
| PUT | `/api/admin/events/:id/languages/:languageId` | Administrator + section permission |
| POST | `/api/admin/events/:id/translate/:langCode` | Administrator + section permission |
| GET | `/api/admin/jobs/:id/languages` | Administrator + section permission |
| PUT | `/api/admin/jobs/:id/languages/:languageId` | Administrator + section permission |
| POST | `/api/admin/jobs/:id/translate/:langCode` | Administrator + section permission |

## events.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/events` | Administrator + section permission |
| POST | `/api/admin/events` | Administrator + section permission |
| DELETE | `/api/admin/events/:id` | Administrator + section permission |
| PUT | `/api/admin/events/:id` | Administrator + section permission |
| GET | `/api/events` | Public website content; CV files excluded |
| GET | `/api/events/stream` | Public website content; CV files excluded |

## eventSubcriber.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/event-subscribers` | Administrator + section permission |
| DELETE | `/api/admin/event-subscribers/:id` | Administrator + section permission |
| POST | `/api/event-subscribe` | Authenticated administrator or candidate |

## formSubmissionEmails.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/settings/primary-cc-mails` | Administrator + section permission |
| DELETE | `/api/admin/settings/primary-cc-mails/:id` | Administrator + section permission |
| GET | `/api/admin/settings/primary-cc-mails/:id` | Administrator + section permission |
| PATCH | `/api/admin/settings/primary-cc-mails/:id` | Administrator + section permission |
| POST | `/api/admin/settings/primary-cc-mails/bulk-delete` | Administrator + section permission |

## jobs.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/jobs` | Public website content; CV files excluded |
| POST | `/api/jobs` | Administrator + section permission |
| DELETE | `/api/jobs/:id` | Administrator + section permission |
| GET | `/api/jobs/:id` | Public website content; CV files excluded |
| PATCH | `/api/jobs/:id` | Administrator + section permission |
| GET | `/api/jobs/by-job-id/:jobId` | Public website content; CV files excluded |

## notify.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/notify-subscribers` | Administrator + section permission |
| DELETE | `/api/admin/notify-subscribers/:id` | Administrator + section permission |
| POST | `/api/notify/subscribe` | Public subscription form; validated and rate-limited |
| GET | `/api/notify/unsubscribe/:token` | Valid unsubscribe token in URL; no website login |
| GET | `/api/notify/unsubscribe/:token/confirm` | Valid unsubscribe token in URL; no website login |
| POST | `/api/notify/unsubscribe/:token/confirm` | Valid unsubscribe token in URL; no website login |
| GET | `/api/notify/unsubscribe/:token/status` | Valid unsubscribe token in URL; no website login |

## partners.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/partners` | Administrator + section permission |
| POST | `/api/admin/partners` | Administrator + section permission |
| DELETE | `/api/admin/partners/:id` | Administrator + section permission |
| GET | `/api/admin/partners/:id` | Administrator + section permission |
| PUT | `/api/admin/partners/:id` | Administrator + section permission |
| GET | `/api/partners` | Public website content; CV files excluded |

## partnerTestimonialLanguageRoutes.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/partners/:id/languages` | Administrator + section permission |
| PUT | `/api/admin/partners/:id/languages/:languageId` | Administrator + section permission |
| POST | `/api/admin/partners/:id/translate/:langCode` | Administrator + section permission |
| GET | `/api/admin/testimonials/:id/languages` | Administrator + section permission |
| PUT | `/api/admin/testimonials/:id/languages/:languageId` | Administrator + section permission |
| POST | `/api/admin/testimonials/:id/translate/:langCode` | Administrator + section permission |

## server.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/interview-availability` | Administrator + section permission |
| POST | `/api/admin/interview-availability` | Administrator + section permission |
| DELETE | `/api/admin/interview-availability/:id` | Administrator + section permission |
| POST | `/api/admin/interview-availability/bulk` | Administrator + section permission |
| GET | `/api/admin/interview-bookings` | Administrator + section permission |
| GET | `/api/admin/interview-custom-requests` | Administrator + section permission |
| GET | `/api/admin/interview-dates` | Administrator + section permission |
| DELETE | `/api/admin/interview-dates/:id` | Administrator + section permission |
| POST | `/api/admin/interview-dates/bulk-update` | Administrator + section permission |
| POST | `/api/admin/interview-dates/toggle` | Administrator + section permission |
| GET | `/api/admin/notifications` | Administrator with full access |
| PATCH | `/api/admin/notifications/:id/read` | Administrator with full access |
| POST | `/api/admin/notifications/read-all` | Administrator with full access |
| GET | `/api/admin/notifications/unread` | Administrator with full access |
| GET | `/api/admin/slot-settings` | Administrator + section permission |
| PATCH | `/api/admin/slot-settings/:id` | Administrator + section permission |
| GET | `/api/admin/users` | Administrator + section permission |
| DELETE | `/api/admin/users/:id` | Administrator + section permission |
| GET | `/api/admin/users/:id` | Administrator + section permission |
| PATCH | `/api/admin/users/:id/block` | Administrator + section permission |
| GET | `/api/categories` | Public website content; CV files excluded |
| POST | `/api/categories` | Administrator + section permission |
| DELETE | `/api/categories/:id` | Administrator + section permission |
| PATCH | `/api/categories/:id` | Administrator + section permission |
| GET | `/api/health` | Authenticated administrator or candidate |
| GET | `/api/test` | Authenticated administrator or candidate |

## socialMedia.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/social-media` | Administrator + section permission |
| POST | `/api/admin/social-media` | Administrator + section permission |
| DELETE | `/api/admin/social-media/:id` | Administrator + section permission |
| PUT | `/api/admin/social-media/:id` | Administrator + section permission |
| GET | `/api/social-media` | Public website content; CV files excluded |

## static files

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/uploads/:filename` | Public website content; CV files excluded |
| GET | `/api/uploads/documents/:filename` | Public website content; CV files excluded |

## team.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/team` | Administrator + section permission |
| POST | `/api/admin/team` | Administrator + section permission |
| DELETE | `/api/admin/team/:id` | Administrator + section permission |
| PUT | `/api/admin/team/:id` | Administrator + section permission |
| DELETE | `/api/admin/team/group-photo` | Administrator + section permission |
| PUT | `/api/admin/team/group-photo` | Administrator + section permission |
| GET | `/api/team` | Public website content; CV files excluded |
| GET | `/api/team/group-photo` | Public website content; CV files excluded |

## testimonials.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/admin/testimonials` | Administrator + section permission |
| POST | `/api/admin/testimonials` | Administrator + section permission |
| DELETE | `/api/admin/testimonials/:id` | Administrator + section permission |
| GET | `/api/admin/testimonials/:id` | Administrator + section permission |
| PUT | `/api/admin/testimonials/:id` | Administrator + section permission |
| GET | `/api/testimonials` | Public website content; CV files excluded |

## upload.js

| Method | Endpoint | Authentication |
|---|---|---|
| POST | `/api/admin/upload` | Administrator + section permission |

## visitors.js

| Method | Endpoint | Authentication |
|---|---|---|
| POST | `/api/visitors/heartbeat` | Public visitor heartbeat |
| POST | `/api/visitors/join` | Public visitor heartbeat |
| POST | `/api/visitors/leave` | Public visitor heartbeat |
| GET | `/api/visitors/live-count` | Administrator + section permission |
| GET | `/api/visitors/public-total` | Public website content; CV files excluded |
| GET | `/api/visitors/stats` | Administrator + section permission |

## volunteers.js

| Method | Endpoint | Authentication |
|---|---|---|
| GET | `/api/volunteers` | Administrator + section permission |
| POST | `/api/volunteers` | Authenticated administrator or candidate |
| DELETE | `/api/volunteers/:id` | Administrator + section permission |
| GET | `/api/volunteers/:id` | Administrator + section permission |
| PUT | `/api/volunteers/:id` | Administrator + section permission |

CV files matching `/api/uploads/resume-*` require Careers permission or verified candidate ownership. Other uploaded images/article documents require any authenticated account.

## Other entry points

`GET /api/healthz` exists only in the alternate app/router entry point. `GET /api/auth/microsoft/status`, `GET /api/auth/microsoft`, and `GET /api/auth/microsoft/callback` are defined but not mounted by the primary server. `GET /` is an API-server status response outside the `/api` namespace.
