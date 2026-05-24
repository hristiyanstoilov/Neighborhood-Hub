# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| main (latest) | ✅ |
| older branches | ❌ |

## Reporting a Vulnerability

If you discover a security vulnerability in Neighborhood Hub, please **do not** open a public GitHub issue.

Instead, report it privately:

- **Email:** harr1@abv.bg
- **Subject:** `[SECURITY] <brief description>`

Include:
- A description of the vulnerability
- Steps to reproduce
- Potential impact
- Any suggested fix (optional)

You will receive a response within **72 hours**. We aim to release a patch within 7 days for critical issues and 30 days for medium/low issues.

## Scope

This policy covers the production deployment of Neighborhood Hub, including:

- Next.js API routes (`packages/nextjs/src/app/api/`)
- Mobile app (`packages/mobile/`)
- Authentication and authorization flows
- Database access and query logic
- Admin panel routes

## Out of Scope

- Denial-of-service via excessive valid requests (rate limiting is in place)
- Issues in third-party dependencies (report to the upstream maintainer)
- Social engineering attacks
- Vulnerabilities that require physical access to the server

## Security Architecture Summary

### Authentication
- Passwords hashed with **bcrypt** (cost factor 12)
- **JWT access tokens** — 15-minute TTL
- **Refresh tokens** — 7-day TTL, rotated on every use, stored in DB for revocation
- Account lockout after **5 failed login attempts** (15-minute hold)
- Email verification required before accessing protected features
- `lockedUntil` enforced on every auth path including token refresh and admin routes

### Authorization
- Role-based access: `user` / `admin`
- Ownership checks on all mutations (`owner_id` / `user_id` filter in WHERE clause)
- Admin routes require both role check and `lockedUntil` check — banned admins cannot bypass lock
- Block system: bidirectional — blocked users cannot interact with each other's content

### Rate Limiting (Upstash Redis)
| Limiter | Scope | Limit |
|---------|-------|-------|
| Login | per IP | 5 req / 15 min |
| Register | per IP | 3 req / 1 hour |
| AI chat | per user_id | 20 req / 1 hour |
| Refresh | per IP+token | 10 req / 1 min |
| API (general) | per IP | 60 req / 1 min |
| Admin destructive | per user_id | 10 req / 1 min |

### Data Protection (GDPR)
- **Data export** (Art. 20): `GET /api/profile/export` returns all user data as JSON — profile, skills, requests, reservations, ratings (given + received), conversations, consents
- **Account deletion** (Art. 17): `DELETE /api/account` cancels active reservations first, then soft-deletes the user row (`deletedAt`). Hard deletion scheduled for 30 days post-request
- **Location data**: neighborhood centroids only — no exact user coordinates stored
- **Consent tracking**: `user_consents` table records consent type, version, granted/revoked timestamps
- **Data retention**: refresh tokens purged after 30 days; audit log retained 1 year; AI messages retained indefinitely (user-initiated)
- **Soft deletes**: `users.deletedAt` and `skills.deletedAt` — data is not hard-deleted immediately

### Audit Logging
All sensitive mutations are written to the `audit_log` table:
- `userId`, `userEmail`, `action` (create/update/delete), `entity`, `entityId`, `ipAddress`, `createdAt`
- Covers: auth events, skill/tool/food mutations, admin actions, profile exports, account deletion

### Input Validation
- All request bodies validated with **Zod** before any DB operation
- UUID validation on all route params (`uuidSchema.safeParse`) — invalid UUIDs return 404 not 500
- File uploads: MIME type validated server-side (`image/jpeg`, `image/png`, `image/webp`), max 5 MB, UUID filename

## Known Issues & Audit Status

A full security audit was conducted on **2026-04-30**. The report is kept private (not committed to the public repository) to avoid disclosing attack vectors for open findings.

**Summary of findings:**

| ID | Severity | Title | Status |
|----|----------|-------|--------|
| H1 | HIGH | Refresh token reuse window (non-atomic rotation) | MITIGATED — best-effort compensation; Neon HTTP prevents full atomicity |
| H2 | HIGH | Forgot-password timing enumeration | OPEN — 150ms random delay not yet applied |
| H3 | HIGH | Email verification token reuse (race condition) | OPEN — single-use CAS guard not yet applied |
| M1 | MEDIUM | Missing `Content-Security-Policy` header | OPEN |
| M2 | MEDIUM | Admin audit log gaps (not all admin actions logged) | PARTIALLY FIXED |
| M3 | MEDIUM | Password reset token not single-use under concurrent requests | OPEN |
| M4 | MEDIUM | `X-Forwarded-For` spoofable for rate limit bypass | OPEN — mitigated by Netlify trusted proxy header |
| M5 | MEDIUM | File upload: no server-side size enforcement at API layer | OPEN — only client-side 5 MB check |

Critical issues found: **0**

## Responsible Disclosure

We ask that you:

1. Give us reasonable time to fix the issue before public disclosure
2. Avoid accessing or modifying other users' data
3. Do not disrupt the service

We will credit researchers who report valid vulnerabilities (unless you prefer to remain anonymous).
