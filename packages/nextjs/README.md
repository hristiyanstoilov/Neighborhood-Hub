# Neighborhood Hub — Next.js App

Next.js 15 (App Router) — backend API + web frontend.

## Prerequisites

- Node.js 20+
- A Neon PostgreSQL database
- An Upstash Redis instance (rate limiting)

## Setup

```bash
cd packages/nextjs
npm install
cp .env.example .env.local
```

Required env vars in `.env.local`:
```
DATABASE_URL=postgresql://...
JWT_SECRET=<32+ char random string>
UPSTASH_REDIS_REST_URL=https://...
UPSTASH_REDIS_REST_TOKEN=...
RESEND_API_KEY=re_...
CLOUDFLARE_R2_BUCKET=...
CLOUDFLARE_R2_ACCESS_KEY_ID=...
CLOUDFLARE_R2_SECRET_ACCESS_KEY=...
CLOUDFLARE_R2_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com
ANTHROPIC_API_KEY=sk-ant-...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Running

```bash
npm run dev:web         # from repo root
# or:
cd packages/nextjs && npm run dev
```

## Route Structure

```
src/app/
├── api/                     # REST API — all routes return { data } or { error }
│   ├── auth/                # register, login, logout, refresh, me, verify-email,
│   │                        # resend-verification, forgot-password, reset-password
│   ├── skills/              # CRUD skill listings
│   ├── skill-requests/      # Booking state machine
│   ├── tools/               # CRUD tool listings
│   ├── tool-reservations/   # Reservation state machine
│   ├── events/              # CRUD events + RSVP
│   ├── drives/              # CRUD community drives + pledges
│   ├── food-shares/         # CRUD food listings + reservations
│   ├── food-reservations/   # User food reservation list
│   ├── conversations/       # Direct messages
│   ├── notifications/       # In-app notifications
│   ├── profile/             # User profile + GDPR export
│   ├── search/              # Full-text cross-module search
│   ├── feed/                # Neighborhood activity feed
│   ├── ratings/             # Skill exchange ratings
│   ├── upload/              # Cloudflare R2 image upload
│   ├── map/                 # Radar map markers
│   ├── me/                  # Authenticated user stats + time-credits
│   ├── docs/                # Self-hosted HTML API documentation
│   ├── admin/               # Admin: users, reports, audit log, dashboard, cleanup
│   └── ai/                  # AI chat + conversation history
└── (web)/                   # Web pages (server + client components)
    ├── page.tsx             # Homepage
    ├── (auth)/              # Login, register, verify-email, forgot-password
    ├── skills/              # Skills listing + detail
    ├── tools/               # Tools listing + detail
    ├── events/              # Events listing + detail
    ├── drives/              # Community drives listing + detail
    ├── food/                # Food shares listing + detail
    ├── profile/             # Own profile + edit
    ├── users/[id]/          # Public user profiles
    ├── my-requests/         # Skill request management
    ├── my-reservations/     # Tool + food reservation management
    ├── conversations/       # Direct messages UI
    ├── feed/                # Activity feed
    ├── leaderboard/         # Points leaderboard
    ├── search/              # Global search results
    ├── notifications/       # In-app notifications
    ├── guidelines/          # Community guidelines
    └── admin/               # Admin panel (role-gated)
```

## Database Migrations

```bash
# Generate migration after schema change:
cd packages/nextjs && npx drizzle-kit generate

# Run migrations (use this, NOT drizzle-kit migrate — hangs with Neon):
npm run db:migrate
```

**Never** modify existing `.sql` files in `src/db/migrations/` — they are immutable once applied.

After manually creating a migration, add an entry to `src/db/migrations/meta/_journal.json` and create `N_snapshot.json` from the previous snapshot.

## Key Patterns

### API Route Handler
```typescript
export const POST = requireVerifiedAuthWithRateLimit(async (req, { user, params }) => {
  try {
    const id = params.id
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const body = await req.json().catch(() => null)
    if (!body) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = mySchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    // ... DB operations ...
    await writeAuditLog({ userId: user.sub, userEmail: user.email, action: 'create', entity: 'my_table', entityId: result.id, ipAddress: getClientIp(req) })
    return NextResponse.json({ data: result }, { status: 201 })
  } catch (err) {
    console.error('[POST /api/my-route]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
```

### Server Action
```typescript
'use server'
import { getActionUser } from '@/lib/action-auth'
import { DEMO_USER_EMAIL } from '@/lib/constants'

export async function myAction(formData: FormData): Promise<MyState> {
  try {
    const user = await getActionUser()
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }
    if (user.email.toLowerCase() === DEMO_USER_EMAIL) return { ok: false, error: 'DEMO_USER_READ_ONLY' }
    // ... logic ...
    return { ok: true }
  } catch (err) {
    console.error('[myAction]', err)
    return { ok: false, error: 'INTERNAL_ERROR' }
  }
}
```

### State Machine CAS Guard
```typescript
// Always fold expected status into the WHERE clause — never trust pre-read check alone
const casWhere = action === 'complete'
  ? and(eq(table.id, id), eq(table.status, 'accepted'))
  : eq(table.id, id)
const [updated] = await db.update(table).set(updates).where(casWhere).returning()
if (!updated) return NextResponse.json({ error: 'INVALID_TRANSITION' }, { status: 422 })
```

### Fire-and-Forget Side Effects
```typescript
// Notifications, emails, badge checks — never block the response
void createNotification({ ... }).catch((e) => console.error('[side-effect]', e))
void sendEmail({ ... }).catch((e) => console.error('[side-effect]', e))
void checkAndAwardBadges(userId).catch((e) => console.error('[side-effect]', e))
```

## Auth Middleware

| Middleware | Use when |
|-----------|----------|
| `requireAuth` | User must be logged in (email not required to be verified) |
| `requireVerifiedAuth` | User must have verified email (most mutations) |
| `requireAuthWithRateLimit` | `requireAuth` + Upstash rate limit |
| `requireVerifiedAuthWithRateLimit` | `requireVerifiedAuth` + Upstash rate limit (default for all write endpoints) |
| `requireAdmin` | Logged-in + role='admin' + lockedUntil check |

## i18n

Translations in `messages/en.json` and `messages/bg.json`. Namespace matches the route segment.

Server components: `const t = await getTranslations('namespace')`
Client components: `const t = useTranslations('namespace')`

## Build

```bash
npm run build:web       # from repo root
```
