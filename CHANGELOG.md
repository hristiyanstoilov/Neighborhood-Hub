# Changelog

All notable changes to Neighborhood Hub are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Security
- CAS (Compare-And-Swap) guards added to all state-machine UPDATE operations — `complete` requires `AND status='accepted'`, `accept`/`reject` require `AND status='pending'`, tool reservation `approve` requires `AND status='pending'`, `return` requires `AND status='approved'`. Prevents double points on concurrent calls
- `requireAdmin` now checks `lockedUntil` — banned admins previously could use all admin routes indefinitely
- Admin last-admin demote uses atomic `UPDATE WHERE COUNT > 1` subquery — prevents race condition leaving zero admins
- Demo user guard added to all Server Actions — REST middleware did not cover Server Action mutations

### Added
- Server Actions: `createPledgeAction`, `cancelPledgeAction` for drives; `rsvpAction`, `cancelRsvpAction` for events — uses `getActionUser()` with full auth chain (lockedUntil, emailVerifiedAt, DEMO_USER_EMAIL guard)
- `lib/action-auth.ts` — shared Server Action auth utility (reads refresh_token cookie, validates against DB)
- `GET /api/docs` — self-hosted HTML API documentation listing 80+ endpoints grouped by module
- `GET /api/me/time-credits` — returns authenticated user's time-credit balance from skill completions
- `ProfileBadgesCard` component — displays earned badges with icons and unlock dates on profile page
- `TimeCreditCardClient` component — fetches and displays time-credit balance on profile page
- Admin users page: search by email/name + role filter + pagination with preserved query params
- `SECURITY.md` expanded: rate limit table, GDPR procedures, audit findings summary, known issues table
- i18n and Server Actions sections added to `AGENTS.md` coding rules
- `dependabot.yml` — automated dependency update PRs
- `packages/mobile/README.md` — Expo setup, screen routing, auth context, mobile-specific rules
- `packages/nextjs/README.md` — Next.js setup, route structure, DB migration workflow

### Fixed
- Re-pledge path (cancelled → pledged) was missing `writeAuditLog` and `updatedAt`
- DELETE RSVP missing `updatedAt` on status update; re-RSVP audit log incorrectly used `action='create'` for an UPDATE
- Drive pledge PATCH `status=fulfilled` was missing `updatedAt` and fire-and-forget email to pledger
- `POST /api/drives/[id]/pledges` missing `writeAuditLog` after pledge creation (ROADMAP false positive — was claimed fixed 2026-05-17)
- `POST /api/events/[id]/rsvp` missing `writeAuditLog` after attendee creation
- Tool reservation queries used `userId` instead of `borrowerId` — caused silent query misses
- Tool DELETE now fetches active borrowers before soft-delete and fires `reservation_cancelled` notification
- Account deletion now cancels all pending/active reservations before soft-delete — counterparties were left with unreachable requests
- Profile GDPR export now includes both `ratingsGiven` (raterId=uid) and `ratingsReceived` (ratedUserId=uid)
- Food search: added `status='available'` filter — previously showed reserved/picked-up items
- Feed actor join: `INNER JOIN users WHERE deletedAt IS NULL` — soft-deleted users' events were visible
- Admin last-admin demote: atomic `UPDATE WHERE COUNT > 1` — race condition could leave zero admins
- `EndorseButton` error state: replaced `<span>` with `<button onClick>` — `span` had no reset path
- Landing page `FeaturesSection` and `HowItWorks` now accept translated strings as props — no more hardcoded English
- Homepage pending badge count added for logged-in users (non-blocking, wrapped in try/catch)
- `DEMO_USER_EMAIL` extracted to `lib/constants.ts` — was duplicated across middleware and 3 action files
- Mobile `register()` now passes `ageConfirmed` from UI checkbox instead of hardcoding `true`

### Added
- Mobile list screens now use `PagedListView` shell component for consistent loading/error/pagination patterns
- Centralized `mobileTheme` tokens for color, spacing, and typography consistency
- Safe area wrapper (`AppScreen`) for iOS notch/home indicator support
- Daily contribution tracking markers on master branch
- CI: smoke-test jobs now fail on push if `SMOKE_AUTH_EMAIL`/`SMOKE_AUTH_PASSWORD` secrets are missing; authenticated smoke jobs are skipped gracefully when secrets are absent
- Security audit document (`docs/SECURITY_AUDIT.md`) with findings and remediation roadmap
- next-intl i18n coding rules section added to `AGENTS.md`
- Demo seed data enriched with 3 new users (Stoyan/Music, Petya/Design, Dimitar/Gardening), 6 new skills, 4 new tools, 4 new food shares, 2 new events, 1 new drive, and additional conversations

### Fixed
- Mobile paginated lists now preserve stale data on transient fetch errors with inline retry affordance
- Footer spinner behavior stabilized on list refresh
- `PagedListView` error state no longer blanks entire list when showing inline error banner
- `picked_up` reservations no longer appear in the active reservations list on the food detail page, preventing an invalid cancel action
- Missing notification type labels for `drive_pledge_cancelled` and `event_rsvp_cancelled` now resolve to the correct translated string instead of falling back to a generic label
- Seed script is now idempotent: `users` insert uses `.onConflictDoNothing()` so partial-run recovery no longer crashes with `TypeError`

### Changed
- Mobile screen layouts migrated from manual safe-area to `AppScreen` component
- Mobile cards (`SkillCard`, `ToolCard`, `RequestCard`) now use theme tokens instead of hardcoded colors
- Full i18n wiring across all web modules: Skills, Tools, Events, Drives, Food, Leaderboard, auth pages, feed, map, notifications, profile, My Requests, and My Reservations — all hardcoded strings replaced with `t()` calls backed by `en.json`/`bg.json`

---

## [0.1.0] – 2026-04-27

### Added
- **Neighborhood Radar (Map)** – Interactive map with markers by type (skills, tools, events, food, drives)
- **Skill Listings** – CRUD API + Web + Mobile screens for offering skills in neighborhood
- **Skill Requests** – Time & date booking with online/hybrid/in-person meeting formats
- **Time Swap State Machine** – pending → accepted/rejected/cancelled → completed transitions
- **Tool Library** (v0.2 backport) – Borrow and lend tools with reservation management
- **Events Module** (v0.3 backport) – Community events + RSVP attendance tracking
- **Community Drives** (v0.3 backport) – Charity/donation drives with pledge tracking
- **Food Sharing** (v0.4 backport) – Share surplus food with neighborhood pickup scheduling
- **Chat & Feed** (v0.5 backport) – Direct messages + neighborhood activity feed
- **Notifications** – Real-time in-app notifications for request/reservation/event updates
- **Leaderboard & Neighbor Score** – Gamification with point system and user rankings
- **Admin Panel** – User management, audit logging, content reports queue
- **AI Chat** – Anthropic Claude integration for skill recommendations and neighborhood help
- **Web Frontend** – 40+ screens covering all modules with Tailwind CSS design
- **Mobile App** – Expo + React Native with 30+ screens and push notifications
- **Authentication** – JWT tokens, email verification, password reset, account lockout
- **Image Uploads** – Cloudflare R2 integration for skill/food/event avatars
- **Search** – Full-text search across skills, tools, events, drives, food
- **Database** – 27 Drizzle ORM tables with migrations on Neon PostgreSQL
- **Rate Limiting** – Upstash Redis for login/register/AI/API endpoints
- **GDPR Compliance** – Data export (Art. 20), account deletion (Art. 17), soft deletes

### Security
- Bcrypt password hashing (cost factor 12)
- Refresh token rotation on every `/api/auth/refresh`
- Account lockout after 5 failed login attempts (15-minute hold)
- Ownership checks on all mutations (filter by user_id/owner_id)
- Zod validation on all request bodies
- No sensitive fields in API responses (password_hash, ip_address, tokens)

### Deployment
- Next.js app deployed on Netlify (serverless)
- Mobile app via Expo Go + local testing
- Database migrations tracked in Git

---

## Versioning Notes

- **v0.1** – MVP: Neighborhood Radar + Time & Skill Swap (Week 1–4)
- **v0.2–0.5** – Backported into v0.1 scope (Tool Library, Events, Community Drives, Food, Chat)
- **v1.0** – Post-capstone: Production polish, accessibility pass, resilience hardening
- **v2.0+** – Long-term: AI features, analytics, API, partnerships, regional expansion

---

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for:
- MVP Boundary and completion status
- Production Polish Pass (must-haves, nice-to-haves)
- Technical Debt Priority (TanStack Query refactor waves)
- Post-engagement feature backlog

See the **Improvement Backlog** section in [docs/ROADMAP.md](docs/ROADMAP.md) for all post-v0.1 items (P1–P5 priorities + User Persona Analysis).
