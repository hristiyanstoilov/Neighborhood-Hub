import { NextRequest, NextResponse } from 'next/server'
import { and, count, desc, eq, isNull } from 'drizzle-orm'
import { db } from '@/db'
import { feedEvents, profiles, users } from '@/db/schema'
import { getClientIp, requireVerifiedAuthWithRateLimit } from '@/lib/middleware'
import { DEFAULT_PROFILE_NAME } from '@/lib/constants'
import { feedPublicRatelimit } from '@/lib/ratelimit'
import { createFeedSchema, listFeedSchema } from '@/lib/schemas/feed'

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    const { success } = await feedPublicRatelimit.limit(ip)
    if (!success) {
      return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })
    }

    const { searchParams } = new URL(req.url)
    const parsed = listFeedSchema.safeParse(Object.fromEntries(searchParams))
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const { limit, page } = parsed.data
    const offset = (page - 1) * limit

    const feedCondition = and(eq(profiles.isPublic, true), isNull(users.deletedAt))

    const [items, [{ total }]] = await Promise.all([
      db
        .select({
          id: feedEvents.id,
          actorName: feedEvents.actorName,
          eventType: feedEvents.eventType,
          targetTitle: feedEvents.targetTitle,
          targetUrl: feedEvents.targetUrl,
          createdAt: feedEvents.createdAt,
        })
        .from(feedEvents)
        .innerJoin(profiles, eq(profiles.userId, feedEvents.actorId))
        .innerJoin(users, eq(users.id, feedEvents.actorId))
        .where(feedCondition)
        .orderBy(desc(feedEvents.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() })
        .from(feedEvents)
        .innerJoin(profiles, eq(profiles.userId, feedEvents.actorId))
        .innerJoin(users, eq(users.id, feedEvents.actorId))
        .where(feedCondition),
    ])

    return NextResponse.json({ data: { items, total, page, limit } })
  } catch (err) {
    console.error('[GET /api/feed]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
}

export const POST = requireVerifiedAuthWithRateLimit(async (req: NextRequest, { user }) => {
  try {
    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = createFeedSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const actorProfile = await db.query.profiles.findFirst({
      where: eq(profiles.userId, user.sub),
      columns: { name: true, isPublic: true },
    })

    if (!actorProfile?.isPublic) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
    }

    const actorName = actorProfile.name ?? DEFAULT_PROFILE_NAME

    const [event] = await db
      .insert(feedEvents)
      .values({
        actorId: user.sub,
        actorName,
        eventType: parsed.data.eventType,
        targetId: parsed.data.targetId,
        targetTitle: parsed.data.targetTitle,
        targetUrl: parsed.data.targetUrl,
      })
      .returning({ id: feedEvents.id })

    return NextResponse.json({ data: { id: event.id } }, { status: 201 })
  } catch (err) {
    console.error('[POST /api/feed]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
