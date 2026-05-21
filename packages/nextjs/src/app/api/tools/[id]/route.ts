import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { tools, toolReservations, categories, locations } from '@/db/schema'
import { eq, and, isNull, inArray } from 'drizzle-orm'
import { apiRatelimit } from '@/lib/ratelimit'
import { getClientIp, requireAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { updateToolSchema } from '@/lib/schemas/tool'
import { uuidSchema } from '@/lib/schemas/skill'
import { queryToolById } from '@/lib/queries/tools'
import { createNotification } from '@/lib/create-notification'

// ─── GET /api/tools/[id] — public detail ────────────────────────────────────

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ip = getClientIp(req)
    const { success } = await apiRatelimit.limit(ip)
    if (!success) return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })

    const { id } = await params
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const tool = await queryToolById(id)
    if (!tool) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })

    return NextResponse.json({ data: tool })
  } catch (err) {
    console.error('[GET /api/tools/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
}

// ─── PUT /api/tools/[id] — update (owner only) ──────────────────────────────

export const PUT = requireAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const id = params.id
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const ip = getClientIp(req)

    const existing = await db.query.tools.findFirst({
      where: and(eq(tools.id, id), eq(tools.ownerId, user.sub), isNull(tools.deletedAt)),
    })
    if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = updateToolSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const { categoryId, locationId, ...rest } = parsed.data

    if (categoryId) {
      const cat = await db.query.categories.findFirst({ where: eq(categories.id, categoryId) })
      if (!cat) return NextResponse.json({ error: 'CATEGORY_NOT_FOUND' }, { status: 400 })
    }
    if (locationId) {
      const loc = await db.query.locations.findFirst({ where: eq(locations.id, locationId) })
      if (!loc) return NextResponse.json({ error: 'LOCATION_NOT_FOUND' }, { status: 400 })
    }

    const [updated] = await db
      .update(tools)
      .set({ ...rest, categoryId: categoryId ?? existing.categoryId, locationId: locationId ?? existing.locationId, updatedAt: new Date() })
      .where(and(eq(tools.id, id), eq(tools.ownerId, user.sub), isNull(tools.deletedAt)))
      .returning()

    await writeAuditLog({
      userId:    user.sub,
      userEmail: user.email,
      action:    'update',
      entity:    'tools',
      entityId:  id,
      ipAddress: ip,
    })

    return NextResponse.json({ data: updated })
  } catch (err) {
    console.error('[PUT /api/tools/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})

// ─── DELETE /api/tools/[id] — soft delete (owner only) ──────────────────────

export const DELETE = requireAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const id = params.id
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const ip = getClientIp(req)

    const existing = await db.query.tools.findFirst({
      where: and(eq(tools.id, id), eq(tools.ownerId, user.sub), isNull(tools.deletedAt)),
    })
    if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })

    // Fetch active borrowers before delete so we know who to notify
    const activeBorrowers = await db
      .select({ borrowerId: toolReservations.borrowerId })
      .from(toolReservations)
      .where(and(eq(toolReservations.toolId, id), inArray(toolReservations.status, ['pending', 'approved'])))

    await db.update(tools).set({ deletedAt: new Date(), updatedAt: new Date() }).where(and(eq(tools.id, id), eq(tools.ownerId, user.sub), isNull(tools.deletedAt)))

    for (const borrower of activeBorrowers) {
      void createNotification({
        userId: borrower.borrowerId,
        type: 'reservation_cancelled',
        entityType: 'tool',
        entityId: id,
      }).catch((e) => console.error('[side-effect]', e))
    }

    await writeAuditLog({
      userId:    user.sub,
      userEmail: user.email,
      action:    'delete',
      entity:    'tools',
      entityId:  id,
      ipAddress: ip,
    })

    return NextResponse.json({ data: { id } })
  } catch (err) {
    console.error('[DELETE /api/tools/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
