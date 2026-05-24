# Neighborhood Hub - QA Regression Pack

Version: 1.2  
Last updated: May 24, 2026  
Status: Active

---

## 1. Goal

Create a repeatable QA process that catches regressions before merge/deploy.

This pack is mandatory for production-polish and post-MVP maintenance work.

---

## 2. Scope

Included:

1. Auth: register, login, logout, protected redirects, rate-limit behavior, password reset, email verification.
2. Skills: list, filters, detail, create/edit, unverified restrictions.
3. Requests: lifecycle transitions, sent/received tabs, cancellation requirements, notifications.
4. Chat/AI: conversation CRUD, message send, recommendations, failure fallback.
5. Profile: view/edit/avatar flow and visibility behavior.
6. Admin access control: non-admin guard and admin route sanity checks.
7. Mobile parity: loading, error, empty states on key screens.
8. Food Sharing: create/list, reservation lifecycle, ownership guards, duplicate prevention.
9. Tools: create/list, reservation lifecycle, date-overlap guard, return flow.
10. Events: create/list, RSVP lifecycle, capacity guard, cancellation.
11. Drives: create/list, pledge lifecycle, fulfill flow.
12. Notifications: creation triggers, mark-read, type filtering.
13. Direct Messages: conversation creation, message send, blocked-user guard.
14. Ratings: submit after completion, profile aggregate update.

Excluded:

1. Performance/load benchmarking.
2. Security penetration testing.
3. New feature discovery outside approved scope.

---

## 3. Test Sets

### Smoke Set (10-15 minutes, every PR)

1. Build passes.
2. Auth happy path works.
3. Protected redirects work.
4. One core mutation flow works.
5. One negative-path error is handled correctly.

### Standard Set (25-40 minutes, every release)

Execute all critical flows by test ID (section 4).

### Deep Set (60+ minutes, large refactors)

1. Extended negative paths.
2. Role and permission edge cases.
3. Multi-step user journey continuity checks.

---

## 4. Regression Matrix (Canonical IDs)

### Auth

1. AUTH-01 Register happy path.
2. AUTH-02 Login with valid credentials.
3. AUTH-03 Invalid login error feedback.
4. AUTH-04 Logout + protected redirect.
5. AUTH-05 Rate limit handling (429).

### Skills

1. SKILL-01 Skills list + filters load.
2. SKILL-02 Skill detail load + CTA rules.
3. SKILL-03 Create skill as verified user.
4. SKILL-04 Create skill blocked for unverified user.

### Requests

1. REQ-01 My Requests sent/received tabs.
2. REQ-02 Valid status transition succeeds.
3. REQ-03 Invalid transition blocked with clear error.

### Chat/AI

1. CHAT-01 New conversation + send message.
2. CHAT-02 Delete conversation with confirmation.
3. CHAT-03 AI recommendations load in chat sidebar.

### Profile

1. PROF-01 Profile view/edit happy path.
2. PROF-02 Avatar upload validation and error handling.

### Admin

1. ADMIN-01 Non-admin denied access to admin routes.
2. ADMIN-02 Admin users/audit pages render (when admin credentials are available).

### Mobile

1. MOB-01 Skills tab loading/error/empty behavior.
2. MOB-02 My Requests loading/error/empty behavior.
3. MOB-03 Profile loading/error/empty behavior.

### Food Sharing

1. FOOD-01 Create food share as verified user → 201, food object returned.
2. FOOD-02 List food shares (public, no auth) → 200, paginated list.
3. FOOD-03 Create reservation as requester → 201, status = pending.
4. FOOD-04 Duplicate active reservation blocked → 409 DUPLICATE_RESERVATION.
5. FOOD-05 Owner approves reservation → 200, reservation status = reserved.
6. FOOD-06 Owner marks picked up → 200, reservation status = picked_up, food status = picked_up.
7. FOOD-07 Requester cancels reservation → 200, status = cancelled.
8. FOOD-08 Non-owner cannot approve/reject/mark picked up → 403 FORBIDDEN.

### Tools

1. TOOL-01 Tools list + filters load → 200, paginated.
2. TOOL-02 Create tool as verified owner → 201, tool object returned.
3. TOOL-03 Reserve tool (non-overlapping dates) → 201, status = pending.
4. TOOL-04 Overlapping reservation blocked → 409 DATE_CONFLICT.
5. TOOL-05 Owner approves reservation → 200, status = approved.
6. TOOL-06 Borrower marks returned → 200, status = returned, points awarded.
7. TOOL-07 Non-owner cannot approve/reject/mark returned → 403 FORBIDDEN.
8. TOOL-08 Delete tool with active reservations → cancels reservations, notifies borrowers.

### Events

1. EVENT-01 Events list + date filter load → 200, paginated.
2. EVENT-02 Create event as verified user → 201, event object returned.
3. EVENT-03 RSVP as attendee → 200, status = attending.
4. EVENT-04 Cancel RSVP → 200, status = cancelled, organizer notified.
5. EVENT-05 Re-RSVP after cancel → 200, status = attending again.
6. EVENT-06 Reduce maxCapacity below current RSVP count → 422 CAPACITY_BELOW_CURRENT_RSVP.
7. EVENT-07 RSVP to full event → 409 EVENT_FULL.
8. EVENT-08 Organizer cancels event → 200, all attendees notified.

### Drives

1. DRIVE-01 Drives list + search load → 200, paginated.
2. DRIVE-02 Create drive as verified user → 201, drive object returned.
3. DRIVE-03 Create pledge → 201, status = pledged, points awarded.
4. DRIVE-04 Cancel pledge → 200, status = cancelled.
5. DRIVE-05 Re-pledge after cancel → 200, status = pledged.
6. DRIVE-06 Organizer marks pledge fulfilled → 200, status = fulfilled, pledger notified.
7. DRIVE-07 Change driveType after active pledges exist → 422 PLEDGES_EXIST.

### Notifications

1. NOTIF-01 Skill request accepted → requester receives notification.
2. NOTIF-02 Food reservation approved → requester receives notification.
3. NOTIF-03 Tool reservation approved → borrower receives notification.
4. NOTIF-04 Mark notification as read → 200, notification dismissed.
5. NOTIF-05 Non-owner cannot read/dismiss another user's notifications → 403.

### Direct Messages

1. DM-01 Create new conversation with another user → 201, conversation returned.
2. DM-02 Send message in existing conversation → 201, message body returned.
3. DM-03 Blocked user cannot send messages → 403 BLOCKED.
4. DM-04 Unverified user cannot create conversation → 403 UNVERIFIED.
5. DM-05 Conversation list excludes blocked-user conversations.

### Ratings

1. RATING-01 Submit rating after skill_request completed → 201, profile avgRating updated.
2. RATING-02 Duplicate rating for same request blocked → 409.
3. RATING-03 Rating for non-completed request blocked → 422.
4. RATING-04 Both rater and rated user receive checkAndAwardBadges trigger.

### Auth — Password Reset & Email Verification

6. AUTH-06 `POST /api/auth/forgot-password` with any email format → always 200 (no enumeration).
7. AUTH-07 `POST /api/auth/reset-password` with valid DB-seeded token → 200, password updated, all refresh tokens revoked.
8. AUTH-08 `POST /api/auth/reset-password` with expired token → 400 TOKEN_EXPIRED.
9. AUTH-09 `POST /api/auth/reset-password` with already-used token → 400 INVALID_TOKEN (single-use enforced).
10. AUTH-10 `POST /api/auth/verify-email` with valid token → 200, emailVerifiedAt set, token cleared from DB.
11. AUTH-11 `POST /api/auth/verify-email` with expired/invalid token → 400 TOKEN_EXPIRED / INVALID_TOKEN.

---

## 5. Test Data Requirements

1. One verified user account.
2. One unverified user account.
3. One admin account.
4. At least two skills in different categories/locations.
5. At least one request per key status where possible.
6. At least one existing AI conversation for delete tests.
7. At least one food share in status `available` owned by the verified user.
8. At least one food reservation in status `pending` made by a second verified user.
9. A password reset token can be seeded directly via SQL for AUTH-07..09 tests (see `scripts/smoke-password-reset.mjs` for the pattern).

---

## 6. Execution Protocol

1. Start with build check.
2. Execute by module order: Auth → Skills → Requests → Tools → Events → Drives → Food → DM → Notifications → Ratings → Chat → Profile → Admin → Mobile.
3. Record each test ID as PASS / FAIL / BLOCKED.
4. For every FAIL: include exact reproduction steps and expected vs actual behavior.
5. End with Go/No-Go release decision.

---

## 7. Evidence Template (Required)

For each failed or blocked scenario, capture:

1. Test ID.
2. Environment (local/staging, branch, commit).
3. Preconditions.
4. Steps.
5. Expected.
6. Actual.
7. Status.
8. Owner + follow-up ticket ID.

---

## 8. Severity Policy

1. Critical: auth bypass, data loss, or broken core business flow.
2. High: major user journey blocked.
3. Medium: journey works with workaround.
4. Low: visual/copy issue with no functional impact.

---

## 9. Release Gate

Merge/deploy is allowed only when:

1. No open Critical/High issues.
2. Smoke set is fully PASS.
3. Standard set is executed for release candidates.
4. Build is green.
5. QA sign-off is present in the release note/PR summary.

---

## 10. Cadence

1. Every PR: Smoke set.
2. Every release: Standard set.
3. Major refactor: Deep set.
4. Monthly: review and update stale IDs and test data assumptions.

---

## 11. Suggested QA Sign-Off Text

"Regression pack executed for this change. Smoke set PASS. No open Critical/High issues. Release decision: GO."
