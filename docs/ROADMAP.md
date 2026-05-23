# Neighborhood Hub – Roadmap

> Last updated: 2026-05-22 (multi-role product audit: 34 new ROADMAP items added across P3/P4/LT Vision from architect review + role-by-role analysis — Skill Sharer, Help Seeker, Tool Lender/Borrower, Event/Drive Organizer, Food Sharer/Receiver, Admin, Anonymous Visitor, Mobile User, Power User, NGO Partner; previous: 2026-05-21 docs pass)

---

## Column Legend

| Column | Values | Meaning |
|--------|--------|---------|
| **Type** | Feature · Security · Bug · Infra · Docs · UX · QA · Refactor · Schema · Legal | Category of work |
| **Difficulty** | Easy · Medium · Hard | Technical complexity — Easy = clear spec + existing pattern, Medium = some judgment needed, Hard = architecture decisions or new territory |
| **Risk** | Low · Med · High | Implementation risk — chance of regression or breaking existing functionality if done wrong |
| **Effort** | S · M · L · XL · XXL | S ≈ 1-2h · M ≈ 4-8h · L ≈ 1-2d · XL ≈ 3-5d · XXL ≈ 1-2wk |
| **Copilot** | ✅ · — | ✅ = mechanical task suitable for a weaker AI agent (Copilot, GPT-4o mini); — = requires Claude (security judgment, architecture, complex cross-system changes) |

> **Good-practice columns not shown here (consider adding when team grows):**
> - **Impact** (High / Med / Low) — estimated user-facing business value, helps compare ROI across items
> - **Depends on** — explicit blockers between items so you can sequence correctly
> - **Status** (Not Started · Blocked · In Progress) — for active sprint tracking
> - **Owner** — who is responsible for delivery

---

## MVP Status

All 5 core modules complete and deployed.

| Version | Module | Status |
|---------|--------|--------|
| v0.1 | Auth + Skill Swap + Map | ✅ Done |
| v0.2 | Tool Library | ✅ Done |
| v0.3 | Events | ✅ Done |
| v0.4 | Food Sharing | ✅ Done |
| v0.5 | Feed + Direct Messages | ✅ Done |

---

## Development Process

### Feature Quality Gate (run after every feature change before commit)

1. **Senior Dev Code Review** — review only changed files; focus on bugs, regressions, error handling, maintainability; order findings by severity with file references.
2. **Senior QA Validation** — run `npm run build:web`; smoke impacted routes/endpoints; validate at least one happy path and one negative path.
3. **Commit Decision** — commit only when critical/high findings are resolved; document rationale for any medium/low left open.

### Milestone Review Protocol

**When to trigger:** end of a session with 5+ commits, before any `git push`, after completing a module, before deployment.

**How to run:** type `/milestone-review` in Claude Code.

| Role | Focus |
|------|-------|
| Senior Architect | Architecture health, schema gaps, API consistency, scaling risks |
| Senior Tech Lead | Code quality, DRY violations, dead code, edge case bugs |
| Senior QA | State machine correctness, race conditions, unguarded paths |
| Docs Sync | ROADMAP alignment, AGENTS.md updates, CLAUDE.md Applied Learning |

---

## Improvement Backlog

### P1 – Critical (blockers / active violations)

| Item | Type | Difficulty | Risk | Effort | Copilot | Description |
|------|------|-----------|------|--------|---------|-------------|
| Server Actions missing outer try/catch | Bug | Easy | High | S | ✅ | ✅ Fixed 2026-05-21 — All 4 Server Actions (`createPledgeAction`, `cancelPledgeAction`, `rsvpAction`, `cancelRsvpAction`) lacked outer try/catch. Any DB error caused an unhandled throw — Next.js returned a generic error boundary instead of `{ ok: false, error: 'INTERNAL_ERROR' }`. Wrapped all action bodies in try/catch. |
| `cancelPledgeAction` missing UUID validation + updatedAt | Bug | Easy | Med | S | ✅ | ✅ Fixed 2026-05-21 — `pledgeId` from hidden form input was passed directly to Postgres without UUID validation, causing `invalid input syntax` 500. Added `uuidSchema.safeParse`. Also added `updatedAt: new Date()` to the cancel update, consistent with all other state-machine mutations. |
| Tool reservation `return` action missing CAS guard | Bug | Easy | High | S | — | ✅ Fixed 2026-05-21 — Added dynamic `casWhere`: approve uses `AND status='pending'`, return uses `AND status='approved'`, cancel/reject use plain id match. Returns 422 if 0 rows updated (concurrent winner took the slot). Also added `awardPoints(borrowerId, TOOL_RETURN_POINTS)` + `checkAndAwardBadges` fire-and-forget on return (was missing entirely). |
| AI chat `response.content[0]` crashes on empty array | Bug | Easy | Med | S | ✅ | ✅ Fixed 2026-05-18 — Anthropic SDK can return empty `content[]` on certain edge cases. `content[0].type` threw on undefined. Changed to `content.find(b => b.type === 'text')?.text ?? ''`. |
| `POST /api/ai/chat` missing outer try/catch | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — Entire handler body had no try/catch. Any DB error outside the inner Anthropic try/catch produced an HTML 500 instead of JSON `{ error }`. Wrapped full handler body in try/catch. |
| `requireAdmin` bypasses account lock | Security | Easy | High | S | — | ✅ Fixed 2026-05-18 — `requireAdmin` chained into `requireAuth` (JWT-only) without checking `lockedUntil`. A banned admin could use all admin routes indefinitely. Added DB lookup for `lockedUntil` in `requireAdmin`. |
| `events/[id]` DELETE missing `updatedAt` | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — Soft-delete on events set `deletedAt` but not `updatedAt`. Cache invalidation and audit trails were unreliable for deleted events. |
| `admin/reports` unpublish missing `updatedAt` | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — Admin unpublish of tools, food, events, and drives did not set `updatedAt: now`. All four cases now updated consistently. |
| `syncFoodShareStatus` logic bug | Bug | Easy | Med | S | ✅ | ✅ Fixed 2026-05-18 — When `pickedUpCount + activeCount >= quantity` but neither alone reached the threshold (e.g. quantity=2, pickedUp=1, active=1), status was incorrectly set to `available`. Fixed condition order: check `pickedUpCount >= quantity` first, then `(activeCount + pickedUpCount) >= quantity` for `reserved`. |
| Skill request concurrent `complete` → double points | Bug | Easy | High | S | — | ✅ Fixed 2026-05-21 — Two concurrent `complete` calls could both read `status=accepted`, both pass the state check, and both award `SKILL_COMPLETE_POINTS` to both parties (double points). Added CAS WHERE guard (`and(eq(id), eq(status,'accepted'))`) on the UPDATE. Also extended CAS to `accept`/`reject` (`AND status='pending'`). Returns 422 if 0 rows updated. |
| `first_drive` badge never awarded | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — `POST /api/drives/[id]/pledges` never called `checkAndAwardBadges`. The `first_drive` badge had no trigger path. Added fire-and-forget call after pledge creation. |
| `five_star_giver` badge never awarded | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — `POST /api/ratings` never called `checkAndAwardBadges`. The `five_star_giver` badge had no trigger path. Added fire-and-forget call after rating insert. |
| AI chat history fetches oldest-first instead of newest | Bug | Easy | Med | S | ✅ | ✅ Fixed 2026-05-18 — `orderBy(asc).limit(20)` returned the first 20 messages ever sent. After message 21, the AI lost all recent context. Fixed: `orderBy(desc).limit(20)` then `.reverse()` to restore chronological order. |
| `GET /api/profile` N+1 sequential location query | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — Location was fetched in a third sequential DB round-trip after user+profile. Collapsed into a single `Promise.all` with a LEFT JOIN on locations in the profile query. |
| Soft-deleted users still appear in public feed | Security | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — `GET /api/feed` joined profiles (isPublic=true) but not users. Soft-deleted users' feed events remained visible. Added `INNER JOIN users WHERE deletedAt IS NULL` to both the items query and the count query. |
| `admin/reports` skill unpublish missing `updatedAt` | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — `case 'skill'` in unpublish switch set `status: 'retired'` and `deletedAt: now` but not `updatedAt: now`. All other cases (tool, food, event, drive) already set `updatedAt`. Cache invalidation and audit trails were unreliable for admin-unpublished skills. |
| Mobile `auth.tsx` `register()` hardcodes `ageConfirmed: true` | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — `register(name, email, password)` always sent `ageConfirmed: true` regardless of actual user consent. UI checkbox prevented submit in normal flow but any programmatic call bypassed age verification. Added `ageConfirmed: boolean` as 4th parameter; call site in `register.tsx` passes actual state. |
| `GET /api/profile` missing try/catch | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-17 — DB errors in the GET handler propagated through `requireAuth`'s catch block, returning a 401 INVALID_TOKEN instead of 500. Wrapped handler body in try/catch. |
| `POST /api/ratings` missing audit log | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-17 — Rating submissions affect `profiles.avgRating` but were not written to `audit_log`. Added `writeAuditLog` call after profile update, consistent with all other write endpoints. |
| Token refresh bypasses account lock | Security | Easy | High | S | — | ✅ Fixed 2026-05-17 — `POST /api/auth/refresh` now checks `user.lockedUntil > now()` before issuing a new access token. Previously a banned user could re-auth indefinitely via refresh token rotation. |
| Expire-stale skill requests use wrong status | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-17 — `expire-stale` route now sets `status: 'cancelled'` not `'rejected'` for timed-out skill requests. `rejected` = active owner decline; timeout = cancellation. |
| Cancelled event can be re-published | Bug | Easy | Med | S | ✅ | ✅ Fixed 2026-05-17 — `PATCH /api/events/[id]` now returns 422 EVENT_ALREADY_CANCELLED if the event is already cancelled. Previously organizers could PATCH status back to 'published' after cancellation. |
| Event notification loop blocks response | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-17 — `await createNotification(...)` inside attendee loop changed to `void ... .catch(...)` in both PATCH (cancel) and DELETE handlers. 100-attendee event would have blocked serverless response for seconds. |
| Drive pledge creation missing audit log | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-21 — `POST /api/drives/[id]/pledges` now calls `writeAuditLog` after pledge insertion (ROADMAP previously claimed fixed 2026-05-17 but the call was never in the code). Also added `writeAuditLog` to `POST /api/events/[id]/rsvp` which was similarly missing. |
| Drive pledge state transition missing updatedAt | Bug | Easy | Low | S | ✅ | ✅ Fixed 2026-05-17 — `PATCH /api/drives/[id]/pledges/[pledgeId]` now includes `updatedAt: new Date()` in the update. Also fixed re-pledge update in POST handler. |
| DB schema drift: defaultLocationId | Bug | Easy | Low | S | ✅ | ✅ Done — Migration 0026 ran against production 2026-05-17. `profiles.defaultLocationId` column now live. |
| Feed privacy GDPR fix | Security | Medium | High | M | — | ✅ Done — `GET /api/feed` now inner-joins `profiles` and filters `isPublic = true`. Private profile events no longer visible. Fixed 2026-05-17. |
| Cookie consent actually blocks PostHog | Legal | Medium | High | M | — | ✅ Done — PostHog provider uses `opt_out_capturing_by_default: true`. No data sent until user explicitly calls `opt_in_capturing()` via consent banner. |
| File upload MIME type validation | Security | Medium | High | M | — | ✅ Done — MIME allowlist + magic byte validation for JPEG/PNG/WebP + 5 MB cap implemented in `/api/upload/route.ts`. |
| Age verification checkbox | Legal | Easy | Low | S | ✅ | ✅ Done — `ageConfirmed: z.literal(true)` added to `POST /api/auth/register` schema. UI checkbox also enforces it. Mobile needs to send the field. |
| Privacy Policy URL for App Store | Legal | Easy | Low | S | ✅ | ✅ Done — `/privacy` page exists and is publicly accessible at `https://neighborhoodhub.bg/privacy`. Use this URL in App Store / Google Play submission forms. |
| Uptime monitoring | Infra | Easy | Low | S | ✅ | ✅ Done (endpoint) — `GET /api/health` returns `{ status, db, ts }` with DB connectivity check. Remaining: register URL on UptimeRobot / Betterstack free tier (5-minute manual setup, external service). |

---

### P2 – High Value (next sprint)

| Item | Type | Difficulty | Risk | Effort | Copilot | Description |
|------|------|-----------|------|--------|---------|-------------|
| **[COURSE REQUIREMENT]** Server Actions for primary web mutations | Refactor/Feature | Medium | Med | L | — | ✅ Partially done 2026-05-21 — `drives/[id]/actions.ts` (`createPledgeAction`, `cancelPledgeAction`) and `events/[id]/actions.ts` (`rsvpAction`, `cancelRsvpAction`) implemented. `pledge-section.tsx` and `rsvp-button.tsx` rewritten with `useActionState` + `<form action={}>`. Auth via refresh token cookie + lockedUntil/emailVerifiedAt check. Remaining: login/register (cookie complexity), skill/tool/food create forms (file upload). REST API unchanged — mobile unaffected. |
| CI/CD pipeline (GitHub Actions) | Infra | Medium | Low | L | ✅ | ✅ Done — `.github/workflows/ci-smoke.yml` runs typecheck + unit + integration + Playwright. Netlify auto-deploys from master via GitHub integration. |
| Cross-module search UX | UX/Feature | Medium | Low | M | — | ✅ Done (backend) — `GET /api/search` now returns `unified` array (all types merged, sorted by ts_rank DESC) alongside per-type arrays. `totalByType.total` added. Frontend search UI still shows per-tab view — needs "All" tab wired to `unified` array (P3 polish). |
| Tool date-overlap enforcement | Bug | Easy | High | S | ✅ | ✅ Done 2026-05-23 — `POST /api/tool-reservations` uses atomic `INSERT ... SELECT ... WHERE NOT EXISTS (overlap)` via `db.execute(sql\`...\`)`. Returns `409 DATE_CONFLICT`. Skipped non-atomic sequential approach; went straight to atomic guard. |
| Data retention automation | Legal/Infra | Medium | Med | L | — | ✅ Done (endpoint) — `POST /api/admin/data-retention` deletes AI messages >12 months and audit log entries >24 months. `POST /api/admin/purge-deleted-users` handles 30-day user purge. Missing: all 3 endpoints need nightly scheduling via n8n or Netlify scheduled function. |
| Push notifications (mobile) | Feature | Hard | Med | XL | — | ✅ Done — `sendPushNotification()` in `lib/push.ts` calls Expo Push API directly (no SDK needed). Called from `createNotification()` for all 24 notification types. DB silent catch bug fixed 2026-05-17. Mobile token registration via `expo-notifications` wired in auth flow. |
| DM spam from unverified accounts | Security/UX | Easy | Low | S | ✅ | ✅ Done — `POST /api/conversations` and `POST /api/conversations/[id]/messages` now use `requireVerifiedAuthWithRateLimit`. Unverified accounts can still read (GET) but cannot send new messages. |
| AI chat: orphaned user message on retry | Bug | Easy | Med | S | ✅ | ✅ Done — If Anthropic returns AI_UNAVAILABLE, a compensating `db.delete` removes the persisted user message so retry starts with clean conversation history and no duplicate context. |
| Gamification balance | Feature | Medium | Low | L | — | ✅ Done — +5 pts on tool returned (borrower), +3 pts on food picked_up (owner), +1 pt on event RSVP (new only, not re-RSVP). 4 new badges added: `first_event`, `first_drive`, `good_neighbor` (5 food shares), `tool_master` (3 returned tool loans). Migration 0029 applied 2026-05-17. |
| Admin: report → content action | Feature | Medium | Med | L | — | ✅ Done — `PATCH /api/admin/reports` with `action: 'unpublish'` removes content per targetType: skill→retired+deleted, tool/food→deletedAt, event/drive→cancelled, user→lockedUntil 2099, message→body '[removed by admin]'. Frontend shows red "Unpublish" button with confirmation dialog + clickable link to view content before acting. |
| Infrastructure cost model | Docs | Easy | Low | M | ✅ | ✅ Done — `docs/INFRASTRUCTURE-COSTS.md` documents free tier limits and projected costs at 1k/10k/100k MAU for all 6 services. Summary: ~$2/mo at 1k, ~$99/mo at 10k, includes cost risk factors. |

---

### P3 – Planned

| Item | Type | Difficulty | Risk | Effort | Copilot | Description |
|------|------|-----------|------|--------|---------|-------------|
| **[COURSE REQUIREMENT]** `GET /api/docs` HTML endpoint | Feature/Docs | Easy | Low | S | ✅ | ✅ Done 2026-05-21 — `packages/nextjs/src/app/api/docs/route.ts` returns a styled HTML page listing 80+ REST endpoints grouped by module (method badge, path, auth level, description). Color-coded by HTTP method. |
| **[COURSE REQUIREMENT]** Verify 10k+ records seeded in production DB | QA/Infra | Easy | Low | S | ✅ | Assignment requires 10k+ records in primary tables. `npm run db:seed:bulk` generates ~12,100 records (200 users, 600 skills, 400 tools, 3,000 skill requests, 2,000 tool reservations, 2,400 messages, 2,000 feed events). **Must confirm `db:seed:bulk` has been run against production Neon DB** — not just available locally. Run once: `DATABASE_URL=<prod_url> npm run db:seed:bulk`. |
| **[COURSE REQUIREMENT — BONUS GAP]** R2 storage bucket backup | Infra | Easy | Low | M | ✅ | ✅ Done 2026-05-21 — `backup.yml` extended with `R2_FILES_BUCKET` env var (from `CLOUDFLARE_R2_FILES_BUCKET` secret) and a weekly Sunday step: `aws s3 sync s3://${R2_FILES_BUCKET}/ s3://${R2_BUCKET}/files/ --delete`. Requires `CLOUDFLARE_R2_FILES_BUCKET` secret set in GitHub repo settings. |
| **[COURSE REQUIREMENT]** Apply missing DB indexes before submission | Performance | Easy | Low | S | ✅ | ✅ Done 2026-05-21 — `feed_events_actor_id_idx` added to `schema.ts` + `migrations/0030_perf_indexes.sql` with `CREATE INDEX CONCURRENTLY IF NOT EXISTS`. Journal entry added to `meta/_journal.json` (idx 30) so `npm run db:migrate` picks it up automatically. Run `npm run db:migrate` against production before submission. |
| Event cancellation notification | Bug/Feature | Easy | Low | S | ✅ | ✅ Done — Both PATCH (cancel) and DELETE on `events/[id]/route.ts` query all `eventAttendees` with status 'attending' and call `createNotification({ type: 'event_cancelled' })` for each. Push notification also fires via `sendPushNotification`. |
| Drive pledge: volunteer time type | Feature | Easy | Low | S | ✅ | `drive_type` enum is `items/money/food/other`. "Volunteer time" is a major NGO category not represented. Add `volunteer` to the enum (requires migration). |
| Mobile: endorsements UI | Feature | Easy | Low | S | ✅ | ✅ Done — `packages/mobile/app/(app)/skills/[id].tsx` has endorsement count display, endorse/un-endorse toggle with optimistic update, hidden for own skills. |
| Admin: user search + filter | Feature | Easy | Low | M | ✅ | ✅ Done 2026-05-21 — API `GET /api/admin/users` accepts `search` (ilike on email+name) and `role` params. Admin page has a search input + role dropdown form that submits as GET; pagination links preserve filter state via `filterHref()` helper. Clear button shown when a filter is active. |
| Mobile: Achievements / Badges screen | Feature | Easy | Low | M | ✅ | ✅ Done 2026-05-18 — `packages/mobile/app/(app)/profile/achievements.tsx` built with StatsCard (points/level/rank/progress bar), earned BadgeCard list, LockedBadgeCard list. Button in profile tab. `GET /api/me/stats` extended to return badges array. |
| Mobile leaderboard screen | Feature | Easy | Low | M | ✅ | Web leaderboard exists; mobile has no equivalent screen. |
| Mobile: offline state | UX | Easy | Low | M | ✅ | `OfflineResponse` 503 is returned on network error, but the UI shows a generic error. Replace with a clear "No internet connection" state with a retry CTA. |
| Mobile: block / report UI | Feature | Easy | Low | M | ✅ | Block and report APIs exist. No UI surface on mobile — users cannot block or report from the app. Safety-critical gap for a community platform. |
| Rating prompt after completion | UX | Easy | Low | M | ✅ | After `skill_request → completed`, user receives no prompt to rate. Add in-app notification + optional modal: "How was your exchange with [Name]?" to increase rating completion rate. |
| PostHog event tracking | Infra | Easy | Low | M | ✅ | PostHog is installed but likely not tracking product events. Add: `skill_requested`, `tool_reserved`, `food_shared`, `event_rsvp`, `search_performed`. Without these, no funnel data exists. |
| Data breach incident response plan | Docs | Easy | Low | S | ✅ | Document KZLD 72-hour notification procedure (GDPR Art. 33). Private ops runbook. |
| i18n remaining web pages | Feature | Easy | Low | L | ✅ | All module pages (skills, tools, events, drives, food, profile, notifications, leaderboard). Auth pages done. next-intl infrastructure done — just needs `useTranslations()` wired per page. Keys exist in `en.json` / `bg.json`. |
| Mobile: Ratings flow | Feature | Medium | Low | L | — | `RatingModal` component + trigger from completed request/reservation cards + public profile reviews section. Same data as web, mobile-specific flow. |
| Mobile: Create + Edit Tool screens | Feature | Medium | Low | L | — | `tools/new.tsx` and `tools/edit/[id].tsx` do not exist on mobile. Users can browse and reserve tools but cannot list their own. |
| Mobile: Edit Event + Edit Drive screens | Feature | Medium | Low | L | — | `events/edit/[id].tsx` and `drives/edit/[id].tsx` do not exist on mobile. |
| Mobile map: wire live API | Feature | Medium | Med | M | — | ✅ Done — Radar screen now fetches `GET /api/map` and renders individual color-coded pins (green=skill, blue=tool, orange=food, purple=event) alongside neighborhood density circles. Remaining: `pinColor` tinting does not apply on Android (iOS only). Performance untested at 2000+ markers. |
| Mobile i18n full implementation | Feature | Medium | Low | L | ✅ | Replace `packages/mobile/lib/i18n.ts` stub with `i18next` + `expo-localization`. EN/BG message files. Read locale from `Localization.locale`. |
| New user onboarding flow | UX | Medium | Low | L | ✅ | After registration + email verify, new user lands on an empty page. Add guided first-use: "Complete your profile", "Browse skills near you", "Post your first skill" with illustrations + CTAs on all empty list pages. Users who don't post within 48h churn at 3-5x (Nextdoor internal data). |
| `users.lastActiveAt` signal | UX/Schema | Easy | Low | S | ✅ | No recency signal on profiles or listings. Users can't tell if a skill/tool offer is from an active neighbor or a dormant account — main reason they won't initiate contact. Add `lastActiveAt` column updated on token refresh, display "Active X days ago" on profile + listing cards. |
| `drive_pledges.amount` schema fix | Schema/Bug | Easy | Low | S | ✅ | `community_drives.currentAmount` is manually maintained with no source of truth in pledges. Progress bar is untrustworthy for real charity drives. Add `amount integer nullable` to `drive_pledges`, compute `currentAmount` via aggregate on read. |
| Community health stats on homepage | UX/Feature | Easy | Low | S | ✅ | ✅ Done 2026-05-21 — Guest hero now shows 4 live counts: skills, tools, events, neighborhoods. Fetched via single `Promise.all` in server component. i18n keys `social_proof_tools` + `social_proof_events` added to en/bg.json. |
| Organizer dashboard | Feature | Medium | Low | L | — | Event and drive organizers have no way to see attendance stats, pledge counts, or engagement for their own content. Add a "My Events" / "My Drives" stats view visible to organizers. |
| Pending request auto-expire | Feature/Infra | Medium | Med | L | — | ✅ Done — `POST /api/admin/expire-stale` bulk-rejects skill requests >30d, cancels tool reservations >14d, cancels food reservations >7d. Missing: no in-app notification or email sent to affected users on expiry. |
| Weekly digest email | Feature | Medium | Low | L | — | Resend is integrated but sends only transactional emails. Add a weekly Sunday digest: "This week in your neighborhood" — new skills nearby, upcoming events, top contributor. Proven D30 retention mechanic for community apps. |
| Mobile: deep links | Infra | Medium | Low | L | — | Email links (reservation approved, skill request accepted) open the web app even when the native app is installed. Implement Universal Links / App Links via Expo so email CTAs route to the native app. |
| Neighborhood Issues (civic reporting) | Feature | Medium | Low | XL | — | Community issue reporting module — adapted FixMyStreet concept without council API integration. Users pin local problems (pothole, broken streetlight, illegal dumping) on the map with photo + title + description. Neighbors upvote and follow issues. Status transitions: `open → acknowledged → resolved` (community-driven, no automated council sync). **Schema** (new table): `neighborhood_issues (id uuid PK, reporterId uuid FK users, locationId uuid FK locations, title varchar(120), description text, photoUrl text, lat numeric, lng numeric, status varchar(16) CHECK(open/acknowledged/resolved), upvoteCount integer default 0, createdAt, updatedAt, deletedAt)` + `issue_upvotes (issueId, userId, PK(issueId,userId))`. **Routes**: `GET/POST /api/issues`, `GET/PATCH/DELETE /api/issues/[id]`, `POST/DELETE /api/issues/[id]/upvote`. **Feed**: `issue_reported` and `issue_resolved` events in `feed_events`. **Map**: issues rendered as distinct red pins on `/api/map` and radar screen. **Auth**: create/upvote requires `requireVerifiedAuthWithRateLimit`; GET is public. Business value: (1) clear differentiator vs Nextdoor — no civic layer exists in any BG competitor; (2) natural NGO/municipality partnership hook (share issue data with local government); (3) high-frequency reason to return daily (users check if their reported issue was resolved); (4) aligns with course FixMyStreet reference — demonstrates real-world civic-tech thinking to evaluators. Fits existing architecture exactly — same patterns as events/drives (soft delete, feed integration, map pins, notifications). |
| "Near me" search | Feature | Hard | Med | XL | — | `GET /api/search` filters by `locationId` (dropdown) but not by distance. Add `lat/lng/radius` params and PostgreSQL `earthdistance` haversine filter. Neon has the extension built-in. Core feature for a neighborhood-based platform. |
| Search: Bulgarian text with English stemmer | Bug/UX | Easy | Low | S | — | ✅ Done — All search modules now use `plainto_tsquery('simple', q)`. Skills, tools, events, food all consistent. |
| AI chat accessible to unverified accounts | Security | Easy | Low | S | — | ✅ Done — `POST /api/ai/chat` now uses `requireVerifiedAuth`. Unverified accounts cannot consume AI quota. |
| Conversation list leaks blocked-user relationships | Privacy | Easy | Low | S | — | ✅ Done — `GET /api/conversations` now queries `userBlocks` for all other participants and filters blocked-user conversations from the response. |
| Tool date-overlap: TOCTOU fix | Bug/Security | Hard | Med | L | — | ✅ Done 2026-05-23 — Implemented in commit `f044497`. Concurrent requests for same tool+dates guaranteed to have only one succeed. |
| Expiry notifications for auto-expired requests | UX/Feature | Easy | Low | M | — | ✅ Done — `POST /api/admin/expire-stale` fires `createNotification` for every expired row: `request_cancelled` (not `request_rejected`) for skill requests, `reservation_cancelled` for tools (borrower + owner), `food_reservation_cancelled` for food. |
| Feed completion events | Schema/UX | Easy | Low | M | — | Feed has only 5 event types (skill_listed, tool_listed, food_shared, drive_opened, event_created). Completions are invisible: an exchange completes with no feed signal. Add: `skill_request_completed`, `tool_returned`, `food_picked_up`, `badge_awarded`, `event_attended`. Each added fire-and-forget from the relevant state-machine transition handler. Makes the feed feel like an active neighborhood, not a notice board. `feedEvents.type` is varchar — no enum migration needed, just extend the set and add `createFeedEvent` calls at each trigger. |
| AI chat: tool calling for real skill/tool search | Feature | Medium | Med | M | — | AI assistant answers general questions but has no access to the actual DB. When a user asks "Who can teach me guitar near me?", the AI responds generically. Add Anthropic `tool_use`: `search_skills(query, locationId?)` calls `GET /api/search`, formats results as a Markdown list, and injects them into the assistant response. Pattern: define tool in system prompt, check `response.stop_reason === 'tool_use'`, execute query, add `tool_result` message, call Anthropic again. Transforms AI from chatbot to an actual neighborhood concierge. |
| AI chat on mobile | Feature | Medium | Low | M | — | AI chat exists only on web. No equivalent on mobile — the feature is completely invisible to app-only users. Add `packages/mobile/app/(app)/chat/ai.tsx`: `TextInput` + `FlatList` for messages + `apiFetch('/api/ai/chat', { method: 'POST', body: { message } })`. Open from an "AI" tab in the chat list screen. Same backend, no API changes. |
| Mobile: unified My Activity tab | UX | Medium | Low | L | — | My Activity is spread across 4 separate bottom-tab screens (my-requests, my-reservations, my-rsvps, my-pledges). Tab bar real estate is scarce and users rarely find all 4. Merge into a single `activity.tsx` screen with `<SectionList>` grouping: Pending, Active, History. Each row links to the relevant detail page. Removes 3 bottom-tab slots and reduces cognitive load significantly. |
| `messages.deletedAt` + `notifications.deletedAt` | Schema/Legal | Easy | Low | M | — | GDPR Art. 17 right to erasure applies to individual messages and notifications — both tables currently lack `deletedAt`. Add soft-delete columns to both via migration. Route: `DELETE /api/conversations/[id]/messages/[msgId]` sets `deletedAt = now()`. GET response replaces deleted body with `'[deleted]'` and omits sender info. Notifications: extend `DELETE /api/notifications/[id]` to set `deletedAt`; GET already filters by `dismissed`; extend to also filter `deletedAt IS NOT NULL`. |
| Gamification level expansion | Feature | Easy | Low | S | ✅ | Level 6 ceiling at 200 pts is too easy — a power user reaches it after ~20 skill exchanges. Expand to 10 levels: 0 / 10 / 30 / 60 / 100 / 200 / 350 / 500 / 750 / 1000. Add titles: Newcomer / Helper / Contributor / Collaborator / Connector / Anchor / Pillar / Mentor / Leader / Legend. Update only `LEVEL_THRESHOLDS` in `lib/constants.ts`. `userStats.level` is computed on read — no data migration needed. |
| "Request again" shortcut | UX | Easy | Low | S | ✅ | After a skill exchange completes, both parties have no shortcut back to the skill listing for a repeat request. Add a "Request this skill again" CTA on `skill-requests/[id]/page.tsx` (visible to requester when `status=completed`) linking to `/skills/[skillId]`. One link, zero API changes. |
| Save / bookmark listings | UX/Feature | Easy | Low | M | ✅ | Users have no way to save a skill, tool, event, or food listing for later. Add `user_bookmarks (id, userId, entityType varchar(16), entityId uuid, createdAt)` with unique `(userId, entityType, entityId)`. Routes: `POST/DELETE /api/bookmarks` + `GET /api/bookmarks?entityType=`. Heart icon on all listing cards; `/my-bookmarks` page with tabs per type. High retention effect — bookmarking is a strong intent signal and pulls users back to the platform. |
| Push notification preferences | UX/Feature | Easy | Low | M | ✅ | All 24 notification types are sent with no per-user control. Add `notification_preferences (userId, type varchar(64), pushEnabled bool, emailEnabled bool, PK(userId, type))`. Settings page: toggle grid per notification type. `createNotification()` checks prefs before firing push. Defaults = all enabled so existing users are unaffected. |
| Tool borrowing history on owner view | UX | Easy | Low | S | ✅ | Tool owners have no visibility into who borrowed their tools and when. Add a "Borrowing history" section on `tools/[id]` page (visible to owner only): query `tool_reservations WHERE toolId=X AND status='returned' ORDER BY updatedAt DESC` — name + date range + rating. All data already exists; pure UI addition. |
| Return date reminder notification | UX/Infra | Easy | Low | S | ✅ | Borrowers have no reminder before their return due date. Add a check in `POST /api/admin/expire-stale`: for `tool_reservations` with `status='approved'` and `endDate = tomorrow`, fire `createNotification({ type: 'tool_return_reminder' })` to the borrower. New notification type requires `notifications.type` CHECK constraint update (migration). |
| Food allergen tags + filter | Feature | Easy | Low | M | ✅ | Food listings have no allergen information — a safety gap. Add `food_shares.allergens text[]` (Postgres array, nullable). UI: checkbox group on create/edit form (Gluten-free, Nut-free, Vegan, Dairy-free, Halal). Filter on listing page: `?allergen=vegan` uses `arrayContains(foodShares.allergens, [allergen])`. Display allergen badges on listing cards and detail page. |
| Event 24h reminder notification | UX/Infra | Easy | Low | S | ✅ | Attendees receive no reminder before an event. In `POST /api/admin/expire-stale` (or dedicated cron): for `event_attendees WHERE status='attending'` where event `startsAt` is within 24–26 hours, fire `createNotification({ type: 'event_reminder' })`. New notification type — requires CHECK constraint migration. Proven +15% attendance rate mechanic (Eventbrite internal data). |
| "New food near me" opt-in alert | Feature | Medium | Low | M | — | Users have no way to be notified when new food appears nearby. Add `food_alerts (id, userId, locationId, createdAt)`. Subscribe button on food listing page. On `POST /api/food-shares` insert: query subscribers for that `locationId`, fire `createNotification({ type: 'food_available_nearby' })` fire-and-forget. Drives repeat daily opens — the highest-frequency engagement mechanic on Hoplr-class apps. |
| Public skill/tool/event browsing (no auth for list pages) | UX/Growth | Easy | Low | M | — | All module list pages redirect to login. `GET /api/skills`, `GET /api/tools`, `GET /api/events`, `GET /api/food-shares` are already rate-limited with `searchPublicRatelimit`. Remove auth gate from list pages (not detail + action). Add "Login to request / RSVP" CTA on action buttons. Dramatically improves conversion — users see real value before registering. Zero data exposure risk. |
| Attendee CSV export for organizers | Feature | Easy | Low | S | ✅ | Event organizers cannot export their attendee list for offline coordination. Add `GET /api/events/[id]/attendees?format=csv` — returns `name,email,rsvpAt` CSV (organizer-only). GDPR: surface consent notice "Your name may be shared with the organizer" at RSVP time. No schema change needed. |
| Demand signal — "I need X" public request | Feature | Medium | Med | XL | — | Current model is supply-first only. Add a reverse marketplace: users post `skill_wanted (id, requesterId, title, description, locationId, expiresAt, createdAt)`. Skill sharers in that location get notified if they have a matching skill (fulltext match on title). "Needs" tab alongside "Offers" on the skills listing page. Closes the cold-start supply-demand gap — even empty neighborhoods show demand signals to new supply. Schema + routes + notification type needed. |

---

### P3 – Security Audit Open Findings (from 2026-04-30 audit)

> Full report: [`docs/SECURITY_AUDIT_2026-04-30.md`](SECURITY_AUDIT_2026-04-30.md)

| Item | Type | Difficulty | Risk | Effort | Copilot | Description |
|------|------|-----------|------|--------|---------|-------------|
| H2: Forgot-password timing enumeration | Security | Easy | Med | S | ✅ | `forgot-password/route.ts` returns faster for non-existent emails (no DB write). Attacker can enumerate valid emails with 92%+ confidence. Fix: add `await new Promise(r => setTimeout(r, 150 + Math.random() * 100))` for non-matching emails to equalise response time. |
| H3: Email verification token reuse | Security | Easy | Med | S | ✅ | `verify-email/route.ts` clears token AFTER the check. Race condition allows token replay if DB connection drops mid-update. Fix: use CAS `UPDATE WHERE id=X AND emailVerificationToken=T`, return `TOKEN_ALREADY_USED` if 0 rows updated. |
| M1: Missing Content-Security-Policy header | Security | Easy | Low | S | ✅ | `next.config.ts` sets `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` but no `Content-Security-Policy`. Add restrictive CSP: `default-src 'self'; script-src 'self' 'nonce-{nonce}'; img-src 'self' data: *.r2.cloudflarestorage.com`. |
| M3: Password reset token not single-use under concurrent requests | Security | Easy | Med | S | — | `reset-password/route.ts` reads token, validates, then clears. Two concurrent requests with same token both pass the validation check before either clears it. Fix: CAS `UPDATE WHERE resetToken=T AND resetTokenExpiresAt > NOW()`, return error if 0 rows. |
| M4: X-Forwarded-For spoofable for rate limit bypass | Security | Easy | Low | S | — | `getClientIp()` reads `X-Forwarded-For` header directly. Attacker can spoof this header on non-Netlify requests to bypass IP-based rate limits. Mitigated on Netlify (trusted proxy sets real IP). Hardening: only trust first IP in chain, log discrepancies. |
| M5: File upload — no server-side size enforcement at API layer | Security | Easy | Low | S | ✅ | `/api/upload/route.ts` validates MIME type but relies on client-side 5 MB check. Server should enforce `content-length` header check and reject if `> 5_242_880` bytes before streaming to R2. |

---

### P4 – Design & UX Polish

| Item | Type | Difficulty | Risk | Effort | Copilot | Description |
|------|------|-----------|------|--------|---------|-------------|
| Mobile map: Android pin colors | Bug/UX | Easy | Low | S | — | `react-native-maps` `pinColor` prop only tints default pins on iOS. On Android, pins render in default red regardless of hex value. Fix: replace `pinColor` prop with a custom `<View>` child marker (colored circle) inside `<Marker>`. |
| Mobile map: marker clustering | Performance | Hard | Low | XL | — | `/api/map` returns up to 2000 markers (500 per type × 4). No clustering — all render at once. On low-end Android devices this causes visible frame drops. Add `?bbox=&zoom=` params to API: at low zoom return neighborhood aggregates, at high zoom return individual markers within bbox. |
| EndorseButton retry on error | Bug/UX | Easy | Low | S | ✅ | ✅ Done 2026-05-21 — Error state now renders a `<button onClick={() => setState('idle')}>` instead of a `<span>`. User can retry without a page refresh. |
| Food expiry countdown | UX | Easy | Low | S | ✅ | `food_shares.availableUntil` shows a static timestamp. Show "Expires in 2 hours" countdown on listing cards for urgency. Client-side only — no API change needed. |
| Accessibility violations (color-contrast) | UX/Legal | Easy | Low | S | ✅ | `text-gray-400` on white bg: 2.6:1 contrast ratio (need 4.5:1 for WCAG AA). Affects footer text, metadata labels, footer links. Tailwind palette upgrade or component refactor. |
| Accessibility violations (link-in-text-block) | UX | Easy | Low | S | ✅ | On /login and /register, "Sign in"/"Sign up" links lack visual distinction from surrounding text. Add underline or font-weight change. |
| JWT key rotation procedure | Docs/Security | Easy | Low | S | ✅ | Document: bump token version counter in DB → force logout all sessions → rotate `JWT_SECRET` env var. |
| Password strength policy + visual meter | Security/UX | Easy | Low | S | ✅ | Registration accepts any 8-character password. Add: (1) check against top-1000 common passwords list (NIST 2024 baseline); (2) visual strength meter on register form — color-coded bar (red/yellow/green) with Weak/Medium/Strong label, updates live as user types. No new library needed — compute score from length + charset variety. Pattern inspired by common password manager UI (color bar + label + "meets all criteria" message). |
| Badge / level-up notifications | Feature | Easy | Low | M | ✅ | No notification when a badge is unlocked or level reached. `checkAndAwardBadges()` inserts silently. Add `createNotification()` after each badge insert + push trigger for mobile. |
| Empty states for new users | UX | Easy | Low | M | ✅ | ✅ Done 2026-05-19 — `EmptyState` and `ErrorState` components built in `src/components/ui/async-states.tsx`. `PackageOpen` icon + fade-in-up animation + optional CTA link. Used on drives, events, food, tools, skills list pages. |
| App Store submission materials | Docs | Easy | Low | M | ✅ | Screenshots EN + BG, descriptions, content rating forms, Google Play Data Safety form. Hard dependency for store submission. |
| Calendar export | Feature | Easy | Low | M | ✅ | `.ics` / Google Calendar deep-link on event detail and confirmed reservations. Standard UX expectation. |
| Mobile build verification in CI | Infra/QA | Medium | Low | M | ✅ | Add EAS build dry-run or `expo export` step to CI. Currently only typecheck runs — bundling errors not caught until manual test. |
| Accessibility pass (WCAG 2.1 AA) | UX/QA | Medium | Low | L | — | Systematic `aria-label`, `aria-expanded`, focus management audit across all pages. EN 301 549 EU standard applies in Bulgaria. |
| Real-time DMs (SSE) | Feature | Hard | Med | XL | — | Messages use 15-second REST polling — 15s latency before a new message appears. Interim fix (1 line): reduce `refetchInterval` 15 000 → 3 000 ms. Full fix: Server-Sent Events on `GET /api/conversations/[id]/stream`. |
| Audit log append-only sink | Security/Infra | Hard | High | XL | — | Critical audit events written to a table a compromised admin could delete. Add separate table with `REVOKE DELETE` or external structured log sink (e.g. Axiom). |
| Per-entity comments (skills, tools, events, drives) | Feature | Medium | Low | XL | — | Users can leave short comments under any listing — replaces the need to DM for public questions ("Is this drill available next weekend?"). Schema: `comments (id, entityType, entityId, authorId, body varchar(1000), createdAt, deletedAt)`. Routes: `GET/POST /api/comments?entityType=skill&entityId=X`, `DELETE /api/comments/[id]`. No edit — delete + re-post is simpler and safer. Owner can delete any comment on their own listing. Soft-delete. Feed event on first comment. Business value: increases engagement without requiring DM (lower friction), creates visible activity signal on listings (proves the platform is alive). |
| Drive activity — active/completed distinction | UX | Easy | Low | S | ✅ | ✅ Done (was already implemented) — Status pill filters (open/completed/cancelled) + drive type filters already exist on `/drives`. No additional work needed. |
| Drives text search | UX/Feature | Easy | Low | S | ✅ | ✅ Done 2026-05-21 — `queryDrivesPage` already supported `search` (ilike on title+description). Wired up: `listDrivesSchema` + API route + page UI (search form above status pills). Pagination and filter pills preserve search state via `buildHref` helper. i18n keys added (en+bg). |
| Lottie animations for key moments | UX | Easy | Low | M | ✅ | Replace static empty states, badge unlock, and reservation success screens with Lottie JSON animations. Library: `lottie-react` (web) + `lottie-react-native` (mobile). Free animations from LottieFiles.com — no design budget needed. Priority spots: (1) empty skill/tool/food list states (replaces `PackageOpen` icon), (2) badge unlock modal after `checkAndAwardBadges` fires, (3) RSVP / pledge / food-pick-up success confirmation. Business value: reduces perceived "emptiness" for new users (highest churn risk), increases badge-unlock dopamine hit (retention mechanic). Zero server changes. Implementation: install `lottie-react`, replace `EmptyState` in `src/components/ui/async-states.tsx` with `<Lottie>` wrapper; badge modal in `src/components/ui/badge-awarded-modal.tsx` (new). |
| Microinteractions (Tailwind motion cues) | UX | Easy | Low | S | ✅ | ✅ Partial 2026-05-21 — (2) All 5 listing cards (skills, tools, food, events, drives) now have `hover:shadow-md hover:-translate-y-0.5 transition-all duration-150` lift effect; (3) All 5 primary CTA `<Link>` buttons now have `active:scale-95 transition-all duration-75` press feedback. Remaining: (1) drive progress bar `transition-all duration-700`; (4) skeleton loaders. |
| Endorsement count on listing cards | UX | Easy | Low | S | ✅ | Skill cards show title, category, owner, location. Endorsement count is already fetched in `skillsWithOwner` query but not displayed on cards. Adding an endorsement badge (e.g. `★ 12`) creates social proof before a user commits to requesting — drives click-through. Zero API changes; surface the existing field in the card component only. |
| Neighborhood leaderboard tab | Feature | Easy | Low | S | ✅ | Global leaderboard lets mid-tier contributors see only top earners. A "My Neighborhood" tab filtered by `locationId=user.locationId` gives local context and motivates users who can win locally even if not globally. Add `?locationId=` param to `GET /api/leaderboard` and a tab toggle on the leaderboard page. Single query change. |
| Verified organization badge | Feature | Easy | Low | S | ✅ | NGOs and municipalities using the platform have no way to signal legitimacy. Add `users.isVerifiedOrg boolean default false`. Admin can toggle it from the user detail page. Verified accounts show "✓ Verified Organization" badge on profile and listings. Drives trust and institutional onboarding. |
| Partnership inquiry form (for-municipalities page) | Feature | Easy | Low | S | ✅ | `/for-municipalities` is a static marketing page with no conversion path. Add a contact form that stores submissions in `partnership_inquiries (id, orgName, contactEmail, message, createdAt)` and emails the admin. Zero external service needed — same Resend pattern as contact form. Removes the "contact us manually" dead end. |
| Admin: moderation queue prioritization | UX/Admin | Easy | Low | S | ✅ | `content_reports` are listed flat — admins have no way to see which content has been reported most. Add a `reportCount` column (or compute via COUNT subquery) to the admin reports view. Sort by report count DESC by default. High-count items are most likely genuine violations; admins should not have to scroll through single-report items first. |
| Admin analytics dashboard | Feature | Medium | Low | L | — | Admins have no visibility into platform health beyond the user table. Add `/admin/analytics` page: daily active users (token refreshes), new registrations per week, skill exchanges completed per month, top neighborhoods by activity. All queries aggregate existing tables — no new schema. Recharts is already installed on the web frontend. |
| Platform-wide announcements | Feature | Medium | Low | M | — | Admins have no way to broadcast messages to all users (maintenance windows, feature announcements, community updates). Add `announcements (id, title, body text, targetRole varchar(16) nullable, expiresAt, createdAt)`. `GET /api/announcements` returns active announcements. Banner component on homepage (web) + push notification on create. |
| Tool `depositNote` field | Feature | Easy | Low | S | ✅ | Tool lenders have no way to specify deposit, condition requirements, or special instructions to borrowers. Add `tools.depositNote varchar(200)` (nullable). Show in tool detail page and reservation confirmation. Zero logic change — purely informational field. |
| Pledge visibility (who else pledged) | Feature | Easy | Low | S | ✅ | Drive pledge lists are private. Showing "12 neighbors have pledged" (anonymized count or opt-in name display) is a proven social proof mechanic that increases conversion. Add aggregate pledge count to `GET /api/drives/[id]`. Optionally: opt-in `showName boolean` on pledge creation (default false) for public pledge lists. |

---

### P5 – Future / Deferred

| Item | Type | Difficulty | Risk | Effort | Copilot | Description |
|------|------|-----------|------|--------|---------|-------------|
| Profile PUT partial update (PATCH) | Refactor/API | Medium | Med | M | — | PUT `/api/profile` clears any field not explicitly sent — all fields default to null. Introduce PATCH semantics so callers update individual fields without resending the full profile. |
| SAST — Semgrep / CodeQL | Security | Medium | Low | M | ✅ | Static analysis for SQL injection, XSS, JWT bypass. Add as a GitHub Actions job. Standard config is well-documented; Copilot can set it up. |
| TanStack Query Wave F | Refactor | Medium | Low | XL | — | Full query migration for food, tools, events on web. Low urgency — all modules stable and consistent. |
| Shared `packages/shared` types | Refactor | Medium | Low | L | — | Shared package for `MapMarker`, `FoodShare`, `ToolReservation` between web and mobile. Eliminates type drift between packages. |
| Pen tester engagement | Security | Hard | Low | XL | — | Active pentest: JWT algo confusion, mass assignment, SSRF via imageUrl, R2 enumeration. Code review is not a substitute for real penetration testing. |

---

## Technical Backlog

> Engineering-focused items — architecture, refactor, and backend correctness. Use this when choosing the next technical task without scanning the full product backlog.

### P3

| Item | Domain | Type | Difficulty | Risk | Effort | Copilot | Description |
|------|--------|------|-----------|------|--------|---------|-------------|
| `writeAuditLog` missing on 4 create routes | Backend | Security | Easy | Low | S | ✅ | `POST /api/tool-reservations`, `POST /api/food-shares/[id]/reservations`, `POST /api/conversations`, `POST /api/conversations/[id]/messages` — all create records with no audit trail. All other create routes have `writeAuditLog`. Add the call after INSERT + before return, consistent with skills/events/drives pattern. Found: arch audit 2026-05-22. |
| `verify-email-content.tsx` silent catch | Frontend | Bug | Easy | Low | S | ✅ | Line 42: `.catch(() => {})` with empty body — if verify-email API fails, user sees nothing (no error state, no retry). Replace with `.catch((e) => { console.error('[verify-email]', e); setError(true) })` and render an error message. |
| `block-button.tsx` silent catch | Frontend | Bug | Easy | Low | S | ✅ | Line 27: `.catch(() => { /* silent */ })` — legitimate design choice (don't reveal blocked status) but network errors are swallowed without logging. Add `console.error('[block-button]', e)` inside the catch while keeping the UI silent. |
| `/api/health` and `/api/docs` unprotected | Infra | Security | Easy | Low | S | ✅ | Both endpoints have no rate limit. `/api/health` does a live DB ping on every request — hammering it is a free DB load vector. Add `searchPublicRatelimit` (30 req/min/IP) matching the pattern on other public endpoints. |
| `db-helpers.ts` `table: any` | Backend | Refactor | Easy | Low | S | ✅ | Line 10: `table: any` in generic helper. Change to `table: PgTable` from `drizzle-orm/pg-core` for type safety. Only `any` in production codebase. |
| `feedEvents.entityType` missing column | Schema | Schema | Easy | Low | S | ✅ | `feedEvents` has no `entityType` field — only `entityId` and a `type` that encodes both entity and action (e.g. `skill_listed`). To support feed filtering by module ("Show only events"), each row needs an explicit `entityType varchar(32)` (skill/tool/event/drive/food). Add column, backfill from existing `type` prefix. Required before any feed-filtering UX can ship. Found: arch audit 2026-05-22. |
| Conversation list N+1 via denormalization | Schema/Performance | Medium | Low | M | ✅ | `GET /api/conversations` fires a `lastMessage` sub-query per conversation (N+1). Add `lastMessageAt timestamptz` and `lastMessagePreview varchar(100)` to the `conversations` table. Update both columns on every `INSERT` into `messages`. Eliminates the N+1 and halves conversation list load time at scale. Found: arch audit 2026-05-22. |
| `events.startsAt < endsAt` DB constraint | Schema | Bug | Easy | Low | S | ✅ | No CHECK constraint at DB level for `startsAt < endsAt`. Zod validates it, but a direct SQL INSERT can violate the invariant. |
| `push_tokens.platform` should be enum | Schema | Schema | Easy | Low | S | ✅ | `platform` is `varchar(16)` with no validation — any string can be stored. Change to `CHECK (platform IN ('ios', 'android', 'web'))` or a Drizzle enum before push notifications are wired up. |
| Pagination default inconsistency | Backend | Bug | Easy | Low | S | ✅ | `queryFoodShares()` and `queryDrivePledges()` default to 100 items; all other queries default to 50. Standardize to 50 across the board. |
| Rate-limit smoke test | QA | QA | Easy | Low | S | ✅ | Fire N+1 rapid requests → assert 429. Verifies Upstash wiring in production. |
| API coverage regression test | QA | QA | Easy | Low | S | ✅ | ✅ Done 2026-05-19 — `src/lib/api-coverage.test.ts` walks all static `/api/` string literals in source and verifies each has a matching `route.ts` handler. Template-literal dynamic calls are correctly skipped. Runs in vitest unit suite (7 files, 174 tests, all pass). |
| Missing DB indexes | Performance | Schema | Easy | Low | S | ✅ | `feed_events.actorId`, `skill_requests (userFromId, status)`, `(userToId, status)`, `messages.senderId` — all missing indexes. Common dashboard and feed queries are full table scans. |
| `drive_pledges` missing amount field | Schema | Bug | Medium | Low | M | — | `community_drives.currentAmount` cannot be computed from pledges — `drive_pledges` has only text `pledgeDescription`, no numeric `amount`. Add `amount integer` and auto-aggregate via query. |
| `state-machine.ts` orphaned utility | Refactor | Refactor | Medium | Low | M | — | ✅ Done 2026-05-17 — Deleted `state-machine.ts` and `state-machine.test.ts`. All 3 state machine routes use inline validation; centralizing added complexity without benefit. TypeScript: 0 errors after deletion. |
| `profiles.avgRating` auto-sync | Schema | Bug | Medium | Med | M | — | `profiles.avgRating` and `ratingCount` can drift from the `ratings` table if a rating is edited or deleted. `POST /api/admin/recalc-ratings` exists but is manual-only. Add automatic trigger or call recalc on rating insert/update/delete. |
| E2E — full skill exchange cycle | QA | QA | Medium | Low | M | — | Playwright: create skill → request → accept → complete → rate. Full happy path across 5 API calls. [Unblocked once DB schema drift migration runs — P1]. |
| Negative / error path smoke tests | QA | QA | Medium | Low | L | — | 401 on unauth requests, 403 on wrong-user mutations, 409 on duplicate reservation, 422 on invalid state transitions — all modules. |
| Missing email notifications | Backend | Feature | Medium | Low | L | — | ✅ Fixed 2026-05-21 — Added `sendEventRsvpConfirmed` (to attendee on RSVP) and `sendDrivePledgeFulfilled` (to pledger on fulfil). Fired fire-and-forget from `POST /api/events/[id]/rsvp` and `PATCH /api/drives/[id]/pledges/[pledgeId]`. Also added `updatedAt: new Date()` to the pledge PATCH update (was missing). All transactional email flows now covered: skill accept, food approve, tool approve/reject, food pickup, RSVP confirm, pledge fulfilled. |
| Unbounded temporal table archival | DB | Infra | Medium | Med | L | — | `audit_log`, `feed_events`, `messages` grow indefinitely. At 1 000 active users × 10 actions/day → 3.6M audit rows/year. Define retention window and add nightly archival/deletion job. |
| **next.config.ts regression** | Infra | Security | Easy | Low | S | ✅ | ✅ Fixed in milestone review 2026-05-15 — restored turbopack alias (i18n), Sentry wrapper, outputFileTracingRoot (Netlify), and connect-src PostHog/Sentry URLs that were accidentally stripped in refactor(ui) commit. |
| Profile page missing badges + time credits | Bug/UX | Medium | Low | M | — | Profile page converted to client component lost `TimeCreditCard` and `AchievementBadges` which required server-side DB data. `DangerZone` and `PointsBadge` were restored in milestone review. Restore time credits and badges by adding client-side data fetching or a dedicated `/api/me/profile-stats` endpoint. |
| Account deletion leaves active reservations orphaned | Bug/UX | Easy | Low | S | ✅ | `DELETE /api/account` soft-deletes the user and revokes tokens but does not cancel active `pending` skill requests, tool reservations, or food reservations. Counterparty is left with an unreachable request. On deletion, cancel all `pending` records belonging to the deleted user with a cancellation reason of `account_deleted`. |
| Drives deadline `formatDeadline` hardcodes `'en-GB'` locale | Bug/i18n | Easy | Low | S | ✅ | `formatDeadline()` in `drives/[id]/page.tsx` always uses `toLocaleDateString('en-GB', ...)`. Bulgarian users see English month names. Use `getLocale()` from `next-intl/server` and pass the active locale to `toLocaleDateString`. |
| Tool reservation TOCTOU | Backend | Security | Hard | High | L | ✅ | ✅ Done 2026-05-23 — Atomic `INSERT ... SELECT ... WHERE NOT EXISTS` eliminates the TOCTOU race. |
| Food quantity race condition | Backend | Security | Medium | High | M | — | ✅ Fixed 2026-05-16 — `PATCH /api/food-shares/[id]/reservations/[reservationId]` (approve action) uses an atomic WHERE-clause subquery so two concurrent approvals cannot both succeed. A post-commit compensating rollback handles READ COMMITTED phantom reads. |
| Tool date-overlap not enforced | Backend | Bug | Medium | Med | M | ✅ | ✅ Done 2026-05-23 — Atomic WHERE NOT EXISTS subquery in INSERT checks all active reservations for the same tool regardless of borrower. |
| `content_reports` orphan table | DB | Cleanup | Easy | Low | S | — | Production DB has `content_reports` table that is not defined in schema.ts or any migration. Likely a renamed predecessor of `reports` (migration 0015). Audit for any references, then drop it. |
| Admin destructive rate limit tightening | Security | Refactor | Easy | Low | S | — | ✅ Fixed 2026-05-21 — Added `adminDestructiveRatelimit` (5 req/min) in `lib/ratelimit.ts`. Applied to `cleanup-orphans` and `purge-deleted-users` replacing the shared `apiRatelimit`. |
| Orphan cleanup pagination | Backend | Scale | Medium | Low | M | — | `POST /api/admin/cleanup-orphans` deletes all orphaned notifications in one query per entity type. At 10k+ orphaned rows this risks a Neon HTTP timeout. Add batch-by-1000 loop with a continuation token and return `{ deleted, remaining }`. |
| `GET /api/conversations` exposes blocked users | Backend | Privacy | Easy | Low | S | ✅ | ✅ Done 2026-05-17 — Bidirectional `userBlocks` query on all conversation partner IDs; blocked conversations filtered before profile/message queries. |
| `skill_endorsements` CHECK constraint drift | Schema | Bug | Easy | Low | S | — | Table was created manually during schema-drift repair with an extra `skill_endorsements_skill_endorser_self_check` constraint not present in migration 0027 or schema.ts. Either add the check to schema.ts + generate a migration, or drop the constraint to eliminate drift. |
| Admin demote last-admin race condition | Security | Medium | High | M | — | ✅ Fixed 2026-05-21 — Replaced read-count-then-update with atomic `db.update(users).where(and(eq(id), eq(role,'admin'), sql\`(SELECT COUNT(*) ...) > 1\`))`. Zero rows returned → 422 CANNOT_DEMOTE_LAST_ADMIN. Handles concurrent demotions safely. |
| Admin soft-delete doesn't cascade to active reservations | Backend | Medium | Med | M | — | Setting `users.deletedAt` does NOT cascade to active `skill_requests`, `tool_reservations`, or `food_reservations` — `ON DELETE CASCADE` only fires on hard DB DELETE. Active reservations remain actionable by the other party. Define product policy: cancel active reservations on soft-delete, or allow them to complete naturally. |
| Admin unpublish doesn't notify event attendees / drive pledgers | UX | Easy | Low | S | ✅ | ✅ Fixed 2026-05-18 — Admin unpublish of `event` now queries `eventAttendees WHERE status='attending'` and fires `event_cancelled` notification for each. `drive` unpublish queries `drivePledges WHERE status='pledged'` and fires `drive_cancelled` for each pledger. |
| Concurrent tool reservation approval → double notification | Bug | Easy | Low | S | — | ✅ Fixed 2026-05-21 — CAS guard included in the dynamic `casWhere` block (same fix as return action above). All state-machine transitions now use status-qualified WHERE clauses. |
| Rate limit IP fallback is hardcoded `127.0.0.1` | Security | Easy | Low | S | ✅ | If all IP headers are missing, `getClientIp` returns `'127.0.0.1'`. All requestors without forwarded headers share one rate limit bucket — one client could exhaust quota for all. Replace fallback with `'unknown-' + hash(user-agent)` or reject the request. |
| `checkAndAwardBadges` parameter untyped | Bug | Easy | Low | S | ✅ | `database = db` default param has no explicit type annotation. Tests or mocks passing partial DB objects won't be caught by TypeScript. Add `database: typeof db = db`. |
| Admin destructive routes missing rate limit | Security | Easy | Low | S | ✅ | `POST /api/admin/cleanup-orphans` and `POST /api/admin/purge-deleted-users` use `requireAdmin` but apply no rate limit. A compromised admin token could trigger unbounded DB deletes. Add `apiRatelimit.limit(user.sub)` guard matching the pattern in other admin routes. |
| `GET /api/ratings` fully public | Security | Easy | Low | S | ✅ | `GET /api/ratings` requires no auth — full rating corpus scraped anonymously with just userId param. Has `searchPublicRatelimit` (30 req/min per IP) so scraping is slowed but not blocked. Consider requiring auth for this endpoint since ratings contain commenter identities. |
| `messages.senderId` missing index | Performance | Schema | Easy | Low | S | ✅ | Already listed under Missing DB indexes (P3) — confirm `messages_unread_idx` covers `senderId` lookup; if not, add explicit index. |
| `datetimepicker.js` shim untyped | Refactor | Bug | Easy | Low | S | ✅ | `packages/mobile/web-shims/datetimepicker.js` is plain JS with no prop types. `onChange` fires `({}, date)` — diverges from native picker which passes `(event, date)`. Convert to `.tsx` with explicit prop interface to prevent silent mismatch on web builds. |
| `cancel` on APPROVED tool reservation allows borrower only | QA | Bug | Easy | Low | S | ✅ | PATCH `/api/tool-reservations/[id]` — when `action=cancel` and `status=approved`, only the borrower is blocked at PENDING, but for APPROVED status both owner and borrower can cancel. Confirm this is intended business logic and document it; currently undocumented. |
| Notification dedup missing | Schema | Bug | Medium | Med | M | — | `createNotification()` does a plain INSERT with no ON CONFLICT guard. Duplicate (userId, type, entityType, entityId) rows possible on retried requests or double-run of `expire-stale`. Add unique index + `onConflictDoNothing()` to prevent spam. |
| Food reservation expiry: owner not notified | Backend | Bug | Easy | Low | S | ✅ | `POST /api/admin/expire-stale` notifies food requester on expiry but not the food share owner. Owner should also receive `food_reservation_cancelled` so they know the pending slot freed up. |
| `skills.categoryId` / `tools.categoryId` missing FK | Schema | Bug | Easy | Med | S | ✅ | ✅ Verified present — `schema.ts:215` has `.references(() => categories.id)` for skills and `schema.ts:347` for tools. Backlog entry was a false positive. |
| `good_neighbor` badge criterion is listings, not exchanges | Gamification | Bug | Easy | Low | S | — | ✅ Fixed 2026-05-17 — `checkAndAwardBadges` now counts `foodReservations WHERE status='picked_up' AND ownerId=userId >= 5`. Previously counted food listings created, which allowed badge farming by posting and deleting. |
| `aiConversations` orphan cleanup after data-retention | Backend | Bug | Easy | Low | S | — | ✅ Fixed 2026-05-17 — `POST /api/admin/data-retention` now deletes `aiConversations` with no remaining messages (via `notExists` subquery) immediately after message deletion. |
| `checkAndAwardBadges` 9-query fan-out performance | Performance | Infra | Easy | Low | M | — | Every gamification event (RSVP, tool return, food pickup) fires 9 parallel DB queries to check all badge criteria. At 1k+ DAU with frequent events this creates significant Neon connection pressure. Consider adding a `user_badge_check_cooldown` (e.g. skip if last check was <60s ago) or caching badge state in `user_stats`. |
| Block/unblock not audited | Security | Refactor | Easy | Low | S | ✅ | ✅ Done 2026-05-17 — `POST` and `DELETE /api/users/[id]/block` now call `writeAuditLog`. Response shape also normalized to `{ data: { blocked: bool } }`. |
| Report creation rate limit too permissive | Security | Refactor | Easy | Low | S | ✅ | ✅ Done 2026-05-17 — `POST /api/reports` now applies `createRatelimit` (10/hr per user) in addition to `apiRatelimit`. Prevents mass-reporting abuse. |
| `state-machine.ts` orphaned utility | Refactor | Refactor | Medium | Low | M | — | ✅ Done 2026-05-17 — Deleted both files. Inline validation is the correct pattern here. |
| `buildSystemPrompt` silent catch | Bug | Easy | Low | S | ✅ | ✅ Done 2026-05-17 — The DB fallback catch in `ai/chat/route.ts:buildSystemPrompt` now logs the error instead of swallowing it silently. |
| `food-reservations GET` filters in app-code | Performance | Refactor | Easy | Low | S | — | ✅ Fixed 2026-05-21 — `queryFoodReservations` now accepts optional `requesterId` param. Route passes `requesterId: user.sub` when caller is not the owner, moving the filter from JS to the DB WHERE clause. |
| `requireAuth` doesn't block deleted/locked users | Security | Design | Medium | Med | M | ✅ Done 2026-05-17 (partial) | `requireVerifiedAuth` now checks `deletedAt IS NULL` and `lockedUntil`. Plain `requireAuth` (read-only routes) still trusts JWT only — deleted users can read data for up to 15 min. Acceptable tradeoff for stateless JWT, but consider a token revocation list if stricter logout is needed. |
| Skill request requester can't cancel ACCEPTED state | Backend | UX | Easy | Low | S | ✅ | ✅ Not a bug — code review confirmed `CANCELLABLE_STATUSES = [PENDING, ACCEPTED]` and the PENDING-only guard applies only to PENDING. Both owner and requester can cancel an ACCEPTED request. ROADMAP entry was incorrect. |
| AI prompt injection via skill title / owner name | Security | Bug | Easy | Med | S | ✅ Done 2026-05-17 | `GET /api/ai/summary` built skillList with unsanitized `r.title` and `r.ownerName`. A user could craft profile name or skill title with injected instructions. Fixed by applying existing `sanitize()` to those fields. |
| GDPR export omits received DMs | Privacy/Legal | Bug | Easy | Low | S | ✅ | ✅ Done 2026-05-23 — `GET /api/profile/export` now exports both `messagesSent` and `messagesReceived` (via JOIN on conversations WHERE uid is participant). |
| Admin event unpublish notifies organizer | Bug | Bug | Easy | Low | S | ✅ | ✅ Done 2026-05-23 — `admin/reports PATCH` event case now fetches `organizerId` and filters `ne(eventAttendees.userId, organizerId)` — organizer no longer receives `event_cancelled` about their own event. |
| Block admin policy gap | Security | Design | Easy | Low | S | — | Users can block admins via `POST /api/users/[id]/block`. Admin contact for moderation purposes is blocked. Add `eq(targetUser.role, 'user')` guard to prevent blocking admin accounts. |
| Middleware auth safety net missing | Security | Design | Medium | Med | M | — | `packages/nextjs/src/middleware.ts` is CORS-only. Zero authentication enforcement at middleware layer. New API routes added without `requireAuth` wrapper are silently public. Consider a default-deny pattern or an explicit audit process for all public routes. |
| Mobile i18n gap — all screens hardcode English | UX/i18n | Feature | Hard | Med | XL | — | All mobile screens (food/[id], tools/[id], skills/[id], index.tsx, radar.tsx) use hardcoded English strings. No translation system exists. Add `expo-localization` + i18n library and extract all user-visible strings to translation keys before expanding mobile coverage. |
| Mobile: tools/[id].tsx UX parity | UX | Bug | Easy | Low | S | ✅ | ✅ Done 2026-05-23 — Error state now shows "Retry" button (calling `toolQuery.refetch()`) instead of "Go back". Loading state now uses `<ActivityIndicator>` instead of plain text. |
| Description fields unbounded text() | Schema | Bug | Easy | Low | M | — | `skills.description`, `tools.description`, `events.description`, `communityDrives.description`, `foodShares.description`, `ratings.comment`, `skillRequests.notes` are all `text()` with no length limit. Add DB-level CHECK constraints (e.g. `char_length(description) <= 5000`) to prevent multi-MB payload injection through the API. |
| `users/search` allows email enumeration | Privacy | Design | Easy | Low | S | — | `GET /api/users/search` searches by `ilike(email, pattern)` so an authenticated user can confirm whether an email is registered. Response returns only `id/name/avatar` (not the email). Intentional for "find by email" UX, but not documented. Decide: keep as-is or restrict to name-only search. |
| `DEMO_USER_EMAIL` constant extracted to `lib/constants.ts` | Refactor | Refactor | Easy | Low | S | ✅ | ✅ Fixed 2026-05-21 — The `'demo@neighborhoodhub.bg'` string was duplicated in `lib/middleware.ts`, `drives/[id]/actions.ts`, and `events/[id]/actions.ts`. Moved to `DEMO_USER_EMAIL` export in `lib/constants.ts`; all 3 files now import it. Single source of truth. |
| Drive edit status regression not blocked | UX/Bug | Design | Easy | Low | S | ✅ | Organizer can set status from `cancelled` back to `open` via the edit form — `PATCH /api/drives/[id]` applies any valid status without a state machine guard. For now acceptable (organizer intent is valid), but should be documented or restricted to `open → completed/cancelled` transitions only. |

### P4

| Item | Domain | Type | Difficulty | Risk | Effort | Copilot | Description |
|------|--------|------|-----------|------|--------|---------|-------------|
| Home page caching | Performance | Performance | Medium | Med | M | — | Home page is `force-dynamic` — full DB queries on every request. Add 60-second `stale-while-revalidate` cache header or Redis cache for categories and locations (rarely change). Reduces DB load ~90% on the most visited page. |
| Mobile unit tests | QA | QA | Medium | Low | L | ✅ | Vitest/Jest for `packages/mobile/lib/` — state hooks, formatting utils. Currently zero test coverage on the mobile package. |
| `schema.ts` split by domain | Refactor | Refactor | Easy | Low | M | ✅ | `packages/nextjs/src/db/schema.ts` is 897 lines with 31 tables. Split into domain files: `auth.ts` (users, refresh_tokens, consents), `skills.ts`, `tools.ts`, `events.ts`, `drives.ts`, `food.ts`, `social.ts` (ratings, feed, blocks, messages), `gamification.ts` (stats, badges). Re-export all from `index.ts`. No logic changes — pure file reorganization. Eliminates scroll fatigue and merge conflicts when two features touch different schema sections. |
| **[COURSE REQUIREMENT]** Android APK build + GitHub Release | Infra | Easy | Low | S | ✅ | Assignment says "Optionally, build Android APK binary and publish it in your GitHub Repo Releases." `eas.json` already has `preview` profile with `buildType: "apk"` pointing to production URL. Steps: (1) `npm install -g eas-cli && eas login` (one-time); (2) `cd packages/mobile && eas build --platform android --profile preview` (~15 min cloud build); (3) download `.apk` from the EAS link; (4) `gh release create v1.0.0 ./neighborhood-hub.apk --title "v1.0.0 — Android APK" --notes "Sideload or install directly"`. Note: EAS will ask for `android.package` on first build — use `bg.neighborhoodhub.app`. Free tier: 30 builds/month. |
| **[COURSE REQUIREMENT]** Rename `lib/queries/` → formal service layer | Refactor | Easy | Low | M | ✅ | Assignment specifies `src/services/` directory with business logic consumed by both Server Actions and REST API. Neighborhood Hub uses `lib/queries/` which is functionally identical but not named `services`. Low grading risk (pure naming), but renaming + adding a thin service wrapper makes the architecture match the spec exactly. |

---

## Long-Term Vision (12+ months)

> Items deliberately excluded from the near-term backlog. They require validated user traction, real usage data, or significant infrastructure investment before they make sense to build. Do not promote to P1–P5 without a concrete trigger (e.g. 1 000 active users, App Store submission, confirmed partner deal).

### Growth & Engagement

| Item | Effort | Description |
|------|--------|-------------|
| Referral / invite system | XL | "Invite your neighbor" — unique link per user, `referrals` table, points awarded on successful registration. Highest-ROI growth mechanic for community apps. Build when user base is established. |
| Streak / re-engagement mechanics | L | "You haven't shared in 3 weeks" notification or streak counter for dormant users. Requires real behavioral data to calibrate thresholds. |
| Saved searches / alerts | XL | `saved_searches` table. Daily job: re-run saved searches → email user if new results appeared since last run. Converts passive visitors into returning users. |
| D7 / D30 retention dashboard | L | "Of users registered last week, how many are active today?" Critical for measuring product-market fit. Add only when user base is large enough to produce meaningful cohorts. |
| Skill request conversion funnel | L | No visibility into: skill viewed → requested → accepted → completed. Without this, the core value proposition cannot be measured or optimized. |
| Referral incentive fine-tuning | M | A/B test incentive sizes + messaging after referral system ships. Requires real user data. |
| Landing page visual rebrand | XL | Hero illustration, testimonials, product screenshots. Post-launch with real users. |

### Content & Organizers

| Item | Effort | Description |
|------|--------|-------------|
| Recurring events | XL | Organizers creating weekly/monthly events must duplicate manually each time. Add `recurrenceRule` field and auto-generate future event instances. Requires schema change. |
| Event waitlist | L | `event_waitlist` table with ordered position + auto-promotion when an attendee cancels. `maxCapacity` currently hard-rejects over-capacity RSVPs. |
| Dispute resolution | XXL | After `skill_request → cancelled`, add structured dispute flow with reason + evidence. Admin receives full request context and can award partial points or issue a warning. |
| Drive pledge export | M | NGOs need to export pledge lists for donor reporting or regulatory compliance. Add CSV/JSON export on the drive detail page for organizers. |
| Contact form tracking | M | Contact form submissions are emailed but not stored in DB. Admin cannot see submission history or track which are answered. Add `contact_submissions` table. |
| Municipality analytics dashboard | XL | `/for-municipalities` is a static marketing page. Institutional partners need aggregate read-only data: total exchanges in their district, top skills, event attendance, active user count. Requires `partnership_requests` table, verified org accounts, and a read-only analytics API scoped to a `locationId`. Build when the first confirmed municipality partner signs on. |
| Drive progress milestones | M | Organizers set a single goal amount. Multi-stage milestones ("Reached 50%!", "Goal met!") create re-engagement moments. Schema: `drive_milestones (id, driveId, targetAmount int, title varchar(80))`. On pledge insert: check if any milestone is newly crossed → fire notification to all pledgers. Build when drive volume justifies the complexity. |
| Community Moderator role | XL | Currently only admins can moderate content. Power users (top leaderboard) have community trust but no tools. Add `role='moderator'` between user and admin: can hide comments, flag content, and silence users for 24h — no destructive delete or ban authority. Draw from top-100 leaderboard with an admin invite flow. Reduces admin workload at scale. Build when DAU > 500 and moderation queue becomes a bottleneck. |

### Technical Depth

| Item | Effort | Description |
|------|--------|-------------|
| Map clustering + bounding box | XL | Map returns up to 500 markers with no clustering. At scale, add `?bbox=north,south,east,west&zoom=N` — at low zoom return neighborhood aggregate counts; at high zoom return individual markers within bbox. |
| Semantic search (pgvector) | XXL | Current search is purely lexical — "уроци по Python" won't find "програмиране за начинаещи". Add embedding generation on CREATE + hybrid ts_rank + cosine similarity. Neon supports `pgvector`. |
| Materialized search vectors | L | `plainto_tsquery()` computed on every search request. Add `GENERATED ALWAYS AS` tsvector columns with GIN indexes on all searchable tables. Revisit if search latency becomes measurable. |
| Hourly time slots for tool reservations | XL | Date + time slot (10:00–12:00) for tool handoff coordination. Requires schema change. |
| Multiple images per listing | XL | `attachments` table for multiple images per skill/tool/food/event listing. |
| ISR for public pages | L | List pages read `searchParams` (opts into dynamic) — ISR doesn't apply without refactoring filtering to client-side. Revisit if DB load becomes a real issue at scale. |
| Suspense intra-page streaming | M | Route-level `loading.tsx` already covers the main UX win. Intra-page `<Suspense>` adds marginal benefit since all data sources are Neon (similar latency). Revisit only if a specific page becomes measurably slow. |
| Gamification redesign | XL | Variable points by complexity, streak mechanics, neighborhood contribution score. Calibrate on real user data after gamification balance (P2) ships. |
| Flat point system redesign | L | All exchanges award equal points regardless of complexity. Redesign when real usage data is available. |
| Multi-dimensional ratings | XL | Current 1-5 star is too coarse and gameable. Split into 3 dimensions: Communication (was available?), Quality (as described?), Reliability (on time?). Each dimension shows separately on profile cards. Requires schema migration (`ratings` table: add `commScore`, `qualityScore`, `reliabilityScore int2`). Build when rating volume is sufficient to make per-dimension averages meaningful (500+ completed exchanges). |
| Skill/Tool availability calendar | XL | Users have no way to signal when they're available to provide a skill or when a tool is free. Calendar grid (Calendly-style) for recurring availability windows. Schema: `availability_slots (id, userId, skillId?, toolId?, dayOfWeek int, startHour int, endHour int)`. Tool borrowers can self-select slots that don't conflict. Build when tool lending reaches 50+ active lenders and scheduling friction is confirmed via user feedback. |
| Visual regression tests | M | Playwright `page.screenshot()` baselines for key pages. Compare on each PR. Low priority until UI stabilizes post-launch. |
| Performance baseline (k6) | M | k6 script targeting main list endpoints — establish p95 latency at 50 VU before/after DB index changes. Run before first significant traffic. |
| Mutation testing (Stryker) | M | Run Stryker on `lib/badges.ts` to verify tests actually catch regressions. |

### Trust & Safety

| Item | Effort | Description |
|------|--------|-------------|
| Phone number verification | XL | Email verification is bypassable with temp-mail services. Add optional phone verification via SMS (Twilio/Vonage) to unlock a "Verified" badge. Required before any significant growth push. |
| Neighborhood address verification | XXL | Users can claim any neighborhood. Postcard-with-code flow or address API cross-check. Prerequisite for high-trust exchanges (tools, in-person skills). |
| Identity verification | XXL | Full ID check (national ID scan) for premium/business accounts. Necessary for high-value or high-trust use cases. |
| DPIA (Data Protection Impact Assessment) | L | GDPR Art. 35 may require a DPIA when processing location data of users at scale. Document when user count reaches a threshold requiring formal assessment. |

### Monetization Infrastructure

| Item | Effort | Description |
|------|--------|-------------|
| Subscription tier in schema | S | Add `subscription_tier varchar` to `users` (free / premium / business). Easier to add early than to migrate 28 tables later. No features gated yet — just the column. |
| Featured listings | M | `is_featured boolean` on skills/tools/events. Featured items appear first in search and lists. Basis for sponsored content revenue. |
| Billing integration | XXL | Stripe or Paddle integration for Premium subscriptions. Build only when subscription tiers are defined and user demand is validated. |
| Business / organizer accounts | XXL | Dedicated analytics dashboard, API access, bulk listing management. Long-term B2B revenue track. |

---

## Product Vision

### User Segments
| Segment | Description |
|---------|-------------|
| Individuals | Regular neighbors and citizens |
| Organizers | Event and campaign organizers |
| Charity | Non-profit organizations and volunteers |
| Businesses | Local businesses and partners |

### Business Model
- **Freemium** — Free core + Premium (AI features, analytics, API)
- **Ad-based** — Local businesses, sponsored content
- **Subscription** — Monthly/yearly for organizers and businesses
- **Partnerships** — NGOs, municipalities, media

### Notes and Risks
- Map on mobile is non-trivial — `react-native-maps` requires separate integration
- Location is neighborhood-level only (no exact address) — GDPR considerations
- Empty state for new users: `npm run db:seed` populates demo locations, categories, users, skills, and requests
- AI integration is a course priority (Week 3), not "after all modules"
