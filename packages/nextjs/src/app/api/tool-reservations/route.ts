import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { toolReservations, tools } from '@/db/schema'
import { eq, and, isNull, sql } from 'drizzle-orm'
import { getClientIp, requireAuthWithRateLimit, requireVerifiedAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { createToolReservationSchema } from '@/lib/schemas/tool-reservation'
import { queryToolReservationsForUser } from '@/services/tool-reservations'
import { isBlocked } from '@/services/blocks'
import { z } from 'zod'
import { createNotification } from '@/lib/create-notification'
import { isUniqueViolation } from '@/lib/db-errors'

// ─── GET /api/tool-reservations — my reservations ───────────────────────────

export const GET = requireAuthWithRateLimit(async (req: NextRequest, { user }) => {
  try {
    const { searchParams } = new URL(req.url)
    const role = searchParams.get('role') === 'owner' ? 'owner' : 'borrower'

    const rawLimit = parseInt(searchParams.get('limit') ?? '20', 10)
    const rawOffset = parseInt(searchParams.get('offset') ?? '0', 10)
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 20
    const offset = Number.isFinite(rawOffset) ? Math.max(rawOffset, 0) : 0

    const rows = await queryToolReservationsForUser(user.sub, role, limit, offset)
    return NextResponse.json({ data: rows, limit, offset })
  } catch (err) {
    console.error('[GET /api/tool-reservations]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})

// ─── POST /api/tool-reservations — create ───────────────────────────────────

export const POST = requireVerifiedAuthWithRateLimit(async (req: NextRequest, { user }) => {
  try {
    const ip = getClientIp(req)

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = createToolReservationSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const { toolId, startDate, endDate, notes } = parsed.data

    const tool = await db.query.tools.findFirst({
      where: and(eq(tools.id, toolId), isNull(tools.deletedAt)),
    })
    if (!tool) return NextResponse.json({ error: 'TOOL_NOT_FOUND' }, { status: 404 })
    if (tool.ownerId === user.sub) return NextResponse.json({ error: 'CANNOT_RESERVE_OWN_TOOL' }, { status: 422 })
    if (tool.status !== 'available') return NextResponse.json({ error: 'TOOL_NOT_AVAILABLE' }, { status: 422 })

    if (await isBlocked(user.sub, tool.ownerId)) return NextResponse.json({ error: 'BLOCKED' }, { status: 403 })

    const start = new Date(startDate)
    const end = new Date(endDate)
    if (end < start) return NextResponse.json({ error: 'VALIDATION_ERROR' }, { status: 400 })

    let reservation
    try {
      // Atomic INSERT: only succeeds when no active reservation overlaps the requested dates.
      // Half-open interval: start < existingEnd AND end > existingStart (touching boundaries OK).
      const result = await db.execute<{ id: string }>(
        sql`INSERT INTO tool_reservations (tool_id, borrower_id, owner_id, start_date, end_date, notes)
            SELECT ${toolId}::uuid, ${user.sub}::uuid, ${tool.ownerId}::uuid, ${start}, ${end}, ${notes ?? null}
            WHERE NOT EXISTS (
              SELECT 1 FROM tool_reservations
              WHERE tool_id = ${toolId}::uuid
              AND status IN ('pending', 'approved')
              AND start_date < ${end}
              AND end_date > ${start}
            )
            RETURNING id`
      )

      if (result.rows.length === 0) {
        return NextResponse.json({ error: 'DATE_CONFLICT' }, { status: 409 })
      }

      ;[reservation] = await db.select().from(toolReservations).where(eq(toolReservations.id, result.rows[0].id))
    } catch (err: unknown) {
      // Unique index: borrower already has an active (pending/approved) reservation for this tool
      if (isUniqueViolation(err, 'tool_reservations_active_idx')) {
        return NextResponse.json({ error: 'DUPLICATE_RESERVATION' }, { status: 409 })
      }
      throw err
    }

    // Notify owner
    void createNotification({
      userId: tool.ownerId,
      type: 'reservation_new',
      entityType: 'tool_reservation',
      entityId: reservation.id,
    }).catch((e) => console.error('[side-effect]', e))

    await writeAuditLog({
      userId: user.sub,
      userEmail: user.email,
      action: 'create',
      entity: 'tool_reservations',
      entityId: reservation.id,
      ipAddress: ip ?? undefined,
    })

    return NextResponse.json({ data: reservation }, { status: 201 })
  } catch (err) {
    console.error('[POST /api/tool-reservations]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
