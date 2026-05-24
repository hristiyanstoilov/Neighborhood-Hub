# Neighborhood Hub – Claude Context

All project instructions, tech stack, coding rules, architecture, and business logic are in **AGENTS.md**.

## Rule #1
Do not make any changes until you have 95% confidence in what you need to build. Ask follow-up questions until you reach that confidence.

## UI Modularity Rule
Step 7 applies: split UI into modular React components and feature folders. Keep these refactors structure-only unless behavior changes are explicitly requested.

## Build Commands
```bash
npm run dev:web                          # Start Next.js dev server
npm run dev:mobile                       # Start Expo dev server
cd packages/nextjs && npx drizzle-kit generate  # Generate DB migration
cd packages/nextjs && npm run db:migrate        # Run migrations (scripts/migrate.ts — drizzle-kit migrate hangs with Neon)
npm run build:web                        # Build web app
```

## Applied Learning
When something fails repeatedly or a workaround is found, add a one-line bullet. Keep under 15 words. Only things that save time in future sessions.

- Neon MCP requires `start <API_KEY>` as args, not env variable.
- Use `@filename` to point Claude at specific files instead of letting it explore freely.
- `apiFetch` must skip `Content-Type` header for `FormData` bodies — fetch sets multipart boundary automatically.
- `drizzle-orm/neon-http` does not support `db.transaction`; use sequential writes + compensation.
- Mobile `npm install` requires `--legacy-peer-deps` due to react-native peer constraints.
- Never hardcode `'image/jpeg'` for mobile image picker — use `asset.mimeType` from expo-image-picker.
- Never pre-seed `drizzle.__drizzle_migrations` without running SQL — causes invisible schema drift.
- Bulk seed: use only terminal statuses (completed/rejected/returned/cancelled) — partial unique indexes reject intra-batch active duplicates.
- `vitest.integration.config.ts` runs before vitest loads `.env.local` — add `dotenv.config({ path: '.env.local' })` at the top.
- `refresh_tokens_expiry_check` requires `expires_at > created_at` — test expired tokens need explicit past `createdAt`.
- Food reservation approval: use atomic WHERE-clause subquery + post-commit compensating rollback — not `db.transaction` (neon-http).
- Bidirectional block check: `or(and(eq(blockerId,A), eq(blockedId,B)), and(eq(blockerId,B), eq(blockedId,A)))` — extract to `lib/queries/blocks.ts`, not inline.
- All admin destructive routes need `apiRatelimit.limit(user.sub)` — `requireAdmin` middleware alone adds no rate limit.
- Fire-and-forget catches: `.catch((e) => console.error('[side-effect]', e))`, never `.catch(() => {})` — silent swallows hide real notification/email failures.
- Date-overlap check: `lt(existing.startDate, newEnd) AND gt(existing.endDate, newStart)` — touching boundaries do NOT conflict (correct half-open interval).
- `react-native-maps` `pinColor` tints default pin on iOS only — Android ignores hex; use custom `<View>` child inside `<Marker>` for cross-platform colors.
- Email sends: await the DB lookup for recipient email, then fire-and-forget only the `send()` call — consistent with food reservation pattern.
- `expire-stale` must cover all 3 reservation types: skillRequests (30d), toolReservations (14d), foodReservations (7d) — food was the easy miss.
- AI chat: persist user message first, then on Anthropic failure do `db.delete(aiMessages).where(eq(id, persistedMsg.id))` — prevents duplicate context on retry.
- DM endpoints: POST conversations + POST messages need `requireVerifiedAuthWithRateLimit` — unverified accounts are a spam vector for DMs.
- Register `ageConfirmed`: `z.literal(true, { message: '...' })` — `errorMap` key doesn't exist in this Zod version, use `message` directly.
- Conversation blocked-user filter: query `userBlocks` once with `inArray` on all `otherUserIds`, build a `Set`, then `Array.filter` — avoids N `isBlocked` calls.
- AI chat rate-limited routes: use `requireVerifiedAuth` (not `requireVerifiedAuthWithRateLimit`) when the route manages its own limiter (`aiRatelimit`) to avoid double rate-limiting.
- Expire-stale skill requests: use `request_cancelled`, not `request_rejected` — timeout ≠ active owner decline.
- Reservation expiry notifications: notify both borrower AND owner — both parties need to know the pending slot freed up.
- Gamification points: only award on NEW RSVP (`isNewRsvp = !existing`), not re-attending after cancel — prevents double-earn.
- Admin unpublish: use `z.discriminatedUnion('action', [...])` when PATCH has two distinct payloads — avoids leaking status field into unpublish branch.
- `messages` table uses `body` column, not `content` — always check schema before writing to message fields.
- Push notifications: `sendPushNotification()` in `lib/push.ts` calls Expo API directly — no SDK needed, just `fetch`. Silent DB catch was a bug, not intentional.
- Search unified view: merge per-type arrays client-side after `Promise.all(jobs)`, sort by `rank` DESC — rank values from ts_rank are comparable across types.
- `innerJoin` is NOT a named export from `drizzle-orm` — use `.innerJoin()` method chain on the query builder instead.
- Token refresh (`/api/auth/refresh`) must check `lockedUntil` — login blocks banned users but refresh does not unless explicitly added.
- Expire-stale skill requests: use `status: 'cancelled'`, not `status: 'rejected'` — timeout ≠ active owner decline (rejected = owner action).
- Badge criteria must count completed transactions, not listings — `good_neighbor` uses `foodReservations WHERE status='picked_up'`, not `foodShares` count.
- `data-retention` must clean up parent rows after child deletion — delete orphaned `aiConversations` (0 messages) with `notExists()` subquery after `aiMessages` bulk delete.
- Every route handler body needs its own try/catch — `requireAuth`/`requireVerifiedAuth` outer catch only wraps token verification, not the handler.
- `requireAdmin` must check `lockedUntil` — it chains into `requireAuth` (JWT only), not `requireVerifiedAuth`, so banned admins bypass the lock check.
- `syncFoodShareStatus`: check `pickedUpCount >= quantity` FIRST, then `(activeCount + pickedUpCount) >= quantity` for `reserved` — mixing picked_up + active counts otherwise falls through to `available`.
- State machine updates that award points need a CAS WHERE guard (`AND status = 'expected_status'`) — without it, concurrent calls both pass the read-time check and award points twice.
- Every gamification trigger (pledge, rating, RSVP, food pickup, tool return, skill complete) needs `checkAndAwardBadges` — missing the call means the badge is never awarded for that user action.
- Admin unpublish switch: set `updatedAt: now` on ALL target types — skill case was missing it, all other cases (tool, food, event, drive) had it.
- Mobile `auth.tsx` `register()`: pass `ageConfirmed` as a parameter — never hardcode `true`; the server requires `z.literal(true)`, UI checkbox must drive the value.
- CAS guard on state machine approve/complete: add `AND status = 'pending'` to WHERE clause — prevents double notification + double email on concurrent approve calls.
- AI chat history: use `orderBy(desc).limit(N).reverse()` — `orderBy(asc).limit(N)` fetches the OLDEST N messages, not the newest; long conversations lose all recent context.
- Feed actor filter: always join `users WHERE deletedAt IS NULL` alongside `profiles WHERE isPublic = true` — soft-deleted users' feed events remain visible without the users join.
- N+1 in GET routes: collapse sequential conditional queries into a `Promise.all` with a LEFT JOIN — profile location is the canonical example.
- CAS guard covers ALL point-awarding transitions — `return` needs `AND status = 'approved'` just like `approve` needs `AND status = 'pending'`; omitting any one causes double points.
- Anthropic response safe access: use `.find(b => b.type === 'text')?.text ?? ''` — `content[0]` crashes if the SDK returns an empty array on edge cases.
- `toDateInput` for date inputs: use `getUTCFullYear/Month/Date()` — local accessors shift deadline ±1 day for non-UTC users (e.g. UTC+3 midnight = prev day local).
- `updateDriveSchema` intentionally omits future-only `.refine()` on `deadline` — edit flow must allow keeping existing past deadlines; only `createDriveSchema` validates future.
- Buttons inside `<form>` without explicit `type` default to `type="submit"` — always add `type="button"` to action buttons (approve, reject, cancel, return) to prevent accidental form submission.
- i18n progress strings: add `field_progress_value` key with `{current}/{goal}` params — never interpolate "of/collected" inline.
- Account deletion: cancel all `pending` reservations/requests on soft-delete — counterparty gets stuck with an unreachable request otherwise.
- Account deletion order: cancel reservations FIRST, then soft-delete — reversed order leaves counterparties stuck if reservation cancel fails post-delete.
- `formatDeadline` locale: pass `getLocale()` from `next-intl/server`, not hardcoded `'en-GB'` — BG users see English month names otherwise.
- `listFeedSchema` uses `page`, not `offset` — route must compute `offset = (page - 1) * limit`; response must return `page` not `offset` for client consistency.
- Badge notifications need DB migration — `notifications.type` CHECK constraint must include `badge_awarded` before `createNotification` can be called from `checkAndAwardBadges`.
- `db/index.ts` Proxy type cast: `(_instance as unknown as Record<...>)[key]` — double cast through `unknown` required; single cast from DB type fails TS strict check.
- All `PATCH/DELETE /api/:resource/[id]` routes need UUID validation at entry — invalid UUIDs cause Postgres `invalid input syntax` (500) instead of clean 404.
- Event DELETE: fetch attendees first, DELETE event, THEN notify — never notify before the write succeeds (drives pattern is canonical).
- UUID validation must also cover nested routes (`pledges/[pledgeId]`, `reservations/[reservationId]`) — both parent and child IDs need `uuidSchema.safeParse`.
- DM POST endpoints (`POST /conversations`, `POST /conversations/[id]/messages`) need `requireVerifiedAuthWithRateLimit` — rule documented in Applied Learning but easy to miss on new routes.
- N+1 in conversation detail: fetch conversation first (need participant IDs), then `Promise.all([profile, unreadCount, lastMessage])` — 4 sequential queries → 1+3 parallel.
- Mobile error codes must match server exactly: server returns `EMAIL_TAKEN`, not `EMAIL_EXISTS` — always grep the route before naming the client key.
- Food search: add `eq(foodShares.status, 'available')` filter — `isNull(deletedAt)` alone does not exclude reserved/picked_up items from results.
- Admin ban: always set `updatedAt: now` alongside `lockedUntil` — any mutation on the users table should update `updatedAt` for audit trail consistency.
- `search/route.ts` `totalByType` is bounded by `limit`, not a true count — consumers should not interpret it as "all matches exist", only as "this many shown".
- Profile export: always include both `ratingsGiven` (raterId = uid) AND `ratingsReceived` (ratedUserId = uid) — GDPR completeness, ratings go both ways.
- API response shape: all POST success responses must use `{ data: ... }` wrapper — never `{ ok: true }` bare — clients check `res.ok` for HTTP status, not JSON body flag.
- RSVP and pledge both need `checkAndAwardBadges` — `first_event` and `first_drive` badges are never awarded otherwise.
- Event cancel/delete notification: filter `ne(eventAttendees.userId, user.sub)` — organizer should not receive a notification about their own cancellation.
- Admin user-actions page: hide action buttons for the current admin's own row — render "You" label instead to avoid confusing FORBIDDEN errors.
- Landing page components (`FeaturesSection`, `HowItWorks`): accept translated strings as props from page.tsx — never hardcode English inside components, use `getTranslations('landing')` in parent.
- Logged-in homepage pending badge: fetch `count(*)` with `or(userFromId, userToId)` after the early guest return — runs only for logged-in users, try/catch makes it non-blocking.
- Guest hero "by {name}": use `t('by', { name })` — `"by"` key exists in en.json/bg.json, hardcoded English was a pre-existing i18n gap.
- `toolReservations` borrower column is `borrowerId`, NOT `userId` — always check schema before querying reservation tables.
- Tool DELETE: fetch active borrowers (`pending`/`approved`) BEFORE soft-delete, notify with `reservation_cancelled` — same pattern as food/event/drive DELETE.
- Skill DELETE: fetch all `skillRequests WHERE skillId=id AND status IN ('pending','accepted')` BEFORE soft-delete, cancel them to `'cancelled'`, notify each `userFromId` with `request_cancelled` — counterparties must know their request is gone.
- GDPR export completeness: export both `messagesSent` (senderId=uid) AND `messagesReceived` (JOIN conversations WHERE uid is participant AND senderId != uid) — received DMs are personal data too.
- Admin event unpublish: filter `ne(eventAttendees.userId, organizerId)` when notifying attendees — organizer must not receive a `event_cancelled` about their own content being removed.
- `checkAndAwardBadges` needed on: event creation, drive creation, food picked_up (owner) — in addition to RSVP, pledge, tool return, skill complete, rating.
- `drives/[id]` GET was missing UUID validation — all public GET `[id]` routes need `uuidSchema.safeParse` even when they delegate to a query helper.
- CAS guards on state-machine PATCH: use dynamic `casWhere` per action — `approve` needs `AND status='pending'`, `return` needs `AND status='approved'`, others use plain id match; 0 rows → 422.
- `awardPoints` for tool return and RSVP were missing — `checkAndAwardBadges` alone is not enough; always fire `awardPoints(userId, POINTS).then(() => checkAndAwardBadges(userId))` at each trigger.
- Admin demote last-admin: use atomic `db.update().where(sql\`(SELECT COUNT(*) ...) > 1\`)` — read-count-then-update allows two concurrent calls to both pass and leave zero admins.
- Tool reservation email: `Promise.all([borrowerUser, tool])` after update, then fire-and-forget `sendToolReservationApproved/Rejected` — consistent with food reservation email pattern.
- EndorseButton error state: use `<button onClick={() => setState('idle')}>` not `<span>` — `<span>` has no reset path; user is stuck until page refresh.
- Admin user search: build `conditions: SQL[]` array, push `or(ilike(email), ilike(name))!` for search + `eq(role, safeRole)` for role, then `.where(conditions.length > 0 ? and(...conditions) : undefined)` — same pattern works in both API route and server-component page.
- Pagination with active filters: use `filterHref(extra)` helper that merges existing params with overrides — prevents losing search/role state on page navigation.
- Drives listing search: `listDrivesSchema` and `buildDriveConditions` must both include `search` — query helper supported it but schema validation blocked it; always check the Zod schema when an API param seems missing.
- `common.clear` i18n key needed when any filter/search form has a clear button — add to both en.json and bg.json alongside `common.filter`.
- Server Actions auth: read `refresh_token` cookie, join to `users` checking `isRevoked=false`, `expiresAt>now`, `deletedAt IS NULL`, `lockedUntil`, `emailVerifiedAt` — mirrors `requireVerifiedAuth` for route handlers.
- Server Action + useState pattern: use `useActionState` for pending/error, local `useState` for optimistic display, `useEffect` to sync state and fire toasts — keeps UX responsive without abandoning Server Actions.
- `GET /api/docs` endpoint: return `new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })` — no `NextResponse.json()`, just bare NextResponse constructor with string body.
- R2 file backup: add `R2_FILES_BUCKET` env var to backup job, add `aws s3 sync` weekly step — requires `CLOUDFLARE_R2_FILES_BUCKET` GitHub secret pointing to the uploads bucket.
- `useActionState` initial state must always be `null` — never pre-populate with server data; useEffect runs on mount and fires toasts/state updates for any non-null initial value.
- Separate state types per Server Action when success shapes differ (`CreatePledgeState` vs `CancelPledgeState`) — sharing one type forces ambiguous return values.
- Manual migration files need a `_journal.json` entry (matching `tag`) to be picked up by `migrate()` — file existing in the folder is not enough; Drizzle only processes journal-registered entries.
- `getActionUser()` belongs in `lib/action-auth.ts` — Server Action auth is identical across features; duplicating it per-file causes drift when security requirements change.
- Server Action utility files must NOT have `'use server'` directive — that directive marks functions as callable Actions, not server-only utilities; remove it and rely on Next.js server boundary.
- Demo user guard in Server Actions: check `user.email.toLowerCase() === 'demo@neighborhoodhub.bg'` immediately after `getActionUser()` — middleware only blocks REST routes, not Server Actions.
- Drizzle snapshot chain: after adding a manual migration to `_journal.json`, create `N_snapshot.json` via Node.js from `(N-1)_snapshot.json` — omitting it causes `drizzle-kit generate` to see the diff and generate a redundant migration.
- Every Server Action body needs an outer try/catch returning `{ ok: false, error: 'INTERNAL_ERROR' }` — Next.js wraps unhandled Action throws in a generic error boundary, not the typed state the UI handles.
- Hidden form inputs passed to DB need UUID validation — `formData.get('pledgeId')` without `uuidSchema.safeParse` causes Postgres `invalid input syntax` 500.
- All shared string constants (`DEMO_USER_EMAIL`, points values) belong in `lib/constants.ts` — duplication across action files and middleware causes silent drift when values change.
- Server Action error codes must all be present in the UI error map — `DEMO_USER_READ_ONLY` returned by the action falls through to `errors.unexpected` if the map is incomplete; add the key to both en.json/bg.json and the component map together.
- ROADMAP "✅ Fixed" entries can be false positives — always grep the actual file before trusting the log; `writeAuditLog` in pledge POST was claimed fixed 2026-05-17 but was never in the code.
- Every POST that creates a record needs `writeAuditLog` — pledge creation and RSVP creation both missed it; the pattern is: write row → fire side-effects → `await writeAuditLog(...)` → return response.
- Email confirmation pattern for user-initiated writes: await DB write, then `void sendXxx(...).catch(...)` fire-and-forget — consistent with food/tool reservation email pattern.
- CAS guards cover ALL state-machine actions, not just `complete` — `accept`/`reject` need `AND status='pending'`, `complete` needs `AND status='accepted'`; 0 rows → 422 INVALID_TRANSITION prevents double-writes on any action.
- Re-entry paths (re-pledge, re-RSVP) need their own `writeAuditLog` + `updatedAt` — they return early before the main audit log call; treat each return path as a complete handler.
- Audit log `action` field on re-entry UPDATE: use `'update'`, not `'create'` — `existing ? 'update' : 'create'` pattern ensures accuracy for audit trail.
- `PATCH` on state-machine tables must include `updatedAt: new Date()` — pledge status update missed it; check every `.set({ status })` call for the missing field.
- Tool date-overlap: atomic `INSERT ... SELECT ... WHERE NOT EXISTS (SELECT 1 FROM tool_reservations WHERE tool_id=... AND status IN ('pending','approved') AND start_date < $end AND end_date > $start)` — the only safe guard; sequential query-then-insert has a TOCTOU window.
- Re-pledge / re-RSVP paths need ALL side effects — `checkAndAwardBadges`, `createNotification`, `writeAuditLog` must all fire on the re-entry UPDATE, not just on the first-time INSERT path.
- `POST /api/reports` must use `requireVerifiedAuthWithRateLimit` — unverified accounts can spam the moderation queue otherwise; all community write routes require verified email.
- CAS guard on `fulfilled` / `picked_up` transitions: `AND status = 'pledged'` (or `'reserved'`) in WHERE, check 0 rows → 422 — prevents duplicate notifications on concurrent organizer calls.
- Food `picked_up`: owner gets `awardPoints(FOOD_PICKUP_POINTS).then(checkAndAwardBadges)`; requester gets `checkAndAwardBadges` only (no points) — requester completed a transaction and is badge-eligible for `good_neighbor`.
- Expire-stale skill requests: use `inArray(['pending', 'accepted'])` and `updatedAt` as activity clock — accepted-but-abandoned requests accumulate as ghost slots; notify BOTH parties (userFromId + userToId) on expiry.
- Cookie `maxAge` must derive from stored token `expiresAt`: `Math.floor((expiresAt.getTime() - Date.now()) / 1000)` — hardcoded constant breaks silently if token TTL changes in `lib/auth.ts`.
- Web-only cookie: wrap `response.cookies.set` in `if (!isMobileRequest)` — mobile clients use body tokens, not httpOnly cookies; setting the cookie unconditionally is a no-op but hides the intent.
- Admin user delete: use `.returning()` on all three cancellation updates, then notify each counterparty fire-and-forget — `createNotification` import must be added; counterparties must not silently lose pending requests.
- `cleanupRefreshTokensForUser` is safe before token revocation — it only deletes `expiresAt < now` OR `isRevoked=true AND old`; the active non-revoked token survives either predicate.
- `cancel` CAS WHERE needs status guard: `inArray(status, CANCELLABLE_STATUSES)` in WHERE — bare `eq(id, id)` allows two concurrent cancel calls to both succeed and double-fire notifications.
- Mirror rule: when a bug is fixed in a REST route, immediately check the equivalent Server Action — re-pledge CAS, cancel rate limit, UUID validation, and audit log all recurred in both (4 incidents).
- `badge_awarded` entityId must be `null` — badge type strings (`'first_skill'`) are not UUIDs; passing them to `entity_id uuid` column throws `invalid input syntax for type uuid`.
- expire-stale activity clock: use `updatedAt` for all 3 types (skills, tools, food) — `createdAt` incorrectly expires recently-touched reservations that were created long ago.
- `checkAndAwardBadges` needed for rated user too: `POST /api/ratings` must call it for both `user.sub` (rater) AND `payload.ratedUserId` — rated user's profile aggregate changes and may unlock badges.
- GDPR export completeness: food reservations need both `asRequester` AND `asOwner` — incoming reservations are personal data of the food share owner; same pattern as `toolReservations`.
- Self-delete (`DELETE /api/account`) must notify counterparties: add `.returning()` to reservation cancellation UPDATEs and fire `createNotification` for each — mirrors admin-delete path.
- Mobile `refreshAccessToken` catch: `Storage.delete('refresh_token')` on network error too — not just on HTTP non-OK — prevents infinite stale-token retry loop on repeated network failures.
- Verify middleware strength symmetry: PATCH/DELETE on a resource should use same or stronger middleware than the corresponding POST — asymmetry found on RSVP DELETE and skill-request PATCH.
- Server Action cancel operations need CAS `AND status='expected'` in WHERE — rate limit was added but status guard was not; REST route had it, Action did not (mirror rule catch).
- Skill-request `complete` notification recipient: `user.sub === existing.userFromId ? existing.userToId : existing.userFromId` — always notify the OTHER party, not always `userToId`.
