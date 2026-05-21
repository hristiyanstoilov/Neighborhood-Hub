import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { communityDrives } from '@/db/schema'
import { and, count, eq } from 'drizzle-orm'
import { apiRatelimit, createRatelimit } from '@/lib/ratelimit'
import { getClientIp, requireVerifiedAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { createDriveSchema, listDrivesSchema } from '@/lib/schemas/drive'
import { buildDriveConditions, queryDrives } from '@/lib/queries/drives'
import { createFeedEvent } from '@/lib/create-feed-event'
import { checkAndAwardBadges } from '@/lib/badges'

// ─── GET /api/drives — public listing ───────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    const { success } = await apiRatelimit.limit(ip)
    if (!success) return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })

    const { searchParams } = new URL(req.url)
    const parsed = listDrivesSchema.safeParse(Object.fromEntries(searchParams))
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const { status, driveType, search, limit, page } = parsed.data
    const conditions = buildDriveConditions({ status, driveType, search })

    const [rows, [{ total }]] = await Promise.all([
      queryDrives({ status, driveType, search, limit, page }),
      db.select({ total: count() }).from(communityDrives).where(and(...conditions)),
    ])

    return NextResponse.json({ data: rows, page, limit, total })
  } catch (err) {
    console.error('[GET /api/drives]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
}

// ─── POST /api/drives — create ───────────────────────────────────────────────

export const POST = requireVerifiedAuthWithRateLimit(async (req: NextRequest, { user }) => {
  try {
    const ip = getClientIp(req)
    const { success: createOk } = await createRatelimit.limit(user.sub)
    if (!createOk) return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = createDriveSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const { title, description, driveType, goalDescription, goalAmount, currentAmount, dropOffAddress, deadline, imageUrl } = parsed.data

    const [drive] = await db.insert(communityDrives).values({
      organizerId:     user.sub,
      title,
      description:     description ?? null,
      driveType,
      goalDescription: goalDescription ?? null,
      goalAmount:      goalAmount ?? null,
      currentAmount:   currentAmount ?? null,
      dropOffAddress:  dropOffAddress ?? null,
      deadline:        deadline ? new Date(deadline) : null,
      imageUrl:        imageUrl ?? null,
    }).returning()

    await writeAuditLog({ userId: user.sub, userEmail: user.email, action: 'create', entity: 'community_drives', entityId: drive.id, ipAddress: ip })

    void createFeedEvent({
      actorId:    user.sub,
      eventType:  'drive_opened',
      targetId:   drive.id,
      targetTitle: drive.title,
      targetUrl:  `/drives/${drive.id}`,
    }).catch((e) => console.error('[side-effect]', e))

    void checkAndAwardBadges(user.sub).catch((e) => console.error('[side-effect]', e))

    return NextResponse.json({ data: drive }, { status: 201 })
  } catch (err) {
    console.error('[POST /api/drives]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
