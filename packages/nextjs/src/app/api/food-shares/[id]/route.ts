import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { foodShares, foodReservations } from '@/db/schema'
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { apiRatelimit } from '@/lib/ratelimit'
import { getClientIp, requireAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { updateFoodShareSchema } from '@/lib/schemas/food'
import { uuidSchema } from '@/lib/schemas/skill'
import { queryFoodShareById } from '@/services/food'
import { createNotification } from '@/lib/create-notification'

type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const ip = getClientIp(req)
    const { success } = await apiRatelimit.limit(ip)
    if (!success) return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })

    const { id } = await params
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const foodShare = await queryFoodShareById(id)
    if (!foodShare) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    return NextResponse.json({ data: foodShare })
  } catch (err) {
    console.error('[GET /api/food-shares/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
}

export const PATCH = requireAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const ip = getClientIp(req)

    const id = params.id
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const foodShare = await db.query.foodShares.findFirst({ where: and(eq(foodShares.id, id), isNull(foodShares.deletedAt)) })
    if (!foodShare) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    if (foodShare.ownerId !== user.sub) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = updateFoodShareSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const updates: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() }
    if (parsed.data.availableUntil !== undefined) {
      updates.availableUntil = parsed.data.availableUntil ? new Date(parsed.data.availableUntil) : null
    }

    const [updated] = await db.update(foodShares).set(updates).where(and(eq(foodShares.id, id), eq(foodShares.ownerId, user.sub))).returning()

    await writeAuditLog({ userId: user.sub, userEmail: user.email, action: 'update', entity: 'food_shares', entityId: id, ipAddress: ip })

    return NextResponse.json({ data: updated })
  } catch (err) {
    console.error('[PATCH /api/food-shares/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})

export const DELETE = requireAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const ip = getClientIp(req)

    const id = params.id
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const foodShare = await db.query.foodShares.findFirst({ where: and(eq(foodShares.id, id), isNull(foodShares.deletedAt)) })
    if (!foodShare) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    if (foodShare.ownerId !== user.sub) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })

    const activeReservations = await db
      .select({ requesterId: foodReservations.requesterId })
      .from(foodReservations)
      .where(and(
        eq(foodReservations.foodShareId, id),
        inArray(foodReservations.status, ['pending', 'reserved']),
      ))

    // Cancel active reservations atomically before soft-deleting the share
    if (activeReservations.length > 0) {
      await db
        .update(foodReservations)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(and(
          eq(foodReservations.foodShareId, id),
          inArray(foodReservations.status, ['pending', 'reserved']),
        ))
    }

    await db.update(foodShares).set({ deletedAt: new Date(), updatedAt: new Date() }).where(and(eq(foodShares.id, id), eq(foodShares.ownerId, user.sub)))

    for (const r of activeReservations) {
      void createNotification({
        userId: r.requesterId,
        type: 'food_share_deleted',
        entityType: 'food_reservation',
        entityId: id,
      }).catch((e) => console.error('[side-effect]', e))
    }

    await writeAuditLog({ userId: user.sub, userEmail: user.email, action: 'delete', entity: 'food_shares', entityId: id, ipAddress: ip })

    return NextResponse.json({ data: { success: true } })
  } catch (err) {
    console.error('[DELETE /api/food-shares/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})