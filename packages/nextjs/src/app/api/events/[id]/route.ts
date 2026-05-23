import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { events, eventAttendees } from '@/db/schema'
import { and, eq, isNull, ne } from 'drizzle-orm'
import { apiRatelimit } from '@/lib/ratelimit'
import { getClientIp, requireVerifiedAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { updateEventSchema } from '@/lib/schemas/event'
import { uuidSchema } from '@/lib/schemas/skill'
import { queryEventById } from '@/services/events'
import { createNotification } from '@/lib/create-notification'

type Ctx = { params: Promise<{ id: string }> }

// ─── GET /api/events/[id] — public detail ───────────────────────────────────

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const ip = getClientIp(req)
    const { success } = await apiRatelimit.limit(ip)
    if (!success) return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })

    const { id } = await params
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const event = await queryEventById(id)
    if (!event) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    return NextResponse.json({ data: event })
  } catch (err) {
    console.error('[GET /api/events/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
}

// ─── PATCH /api/events/[id] — organizer edit / status change ────────────────

export const PATCH = requireVerifiedAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const ip = getClientIp(req)

    const id = params.id
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const event = await db.query.events.findFirst({ where: and(eq(events.id, id), isNull(events.deletedAt)) })
    if (!event) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    if (event.organizerId !== user.sub) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = updateEventSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    // Cancelled is a terminal status — no further transitions allowed
    if (event.status === 'cancelled') {
      return NextResponse.json({ error: 'EVENT_ALREADY_CANCELLED' }, { status: 422 })
    }

    // Validate endsAt > startsAt when either is being updated
    const effectiveStartsAt = parsed.data.startsAt ? new Date(parsed.data.startsAt) : event.startsAt
    if (parsed.data.endsAt && new Date(parsed.data.endsAt) <= effectiveStartsAt) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: 'endsAt must be after startsAt' }, { status: 400 })
    }

    const updates: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() }
    if (parsed.data.startsAt) updates.startsAt = new Date(parsed.data.startsAt)
    if (parsed.data.endsAt)   updates.endsAt   = new Date(parsed.data.endsAt)

    const [updated] = await db.update(events).set(updates).where(and(eq(events.id, id), eq(events.organizerId, user.sub))).returning()

    // Notify attendees if organizer cancels the event — fire-and-forget to avoid
    // blocking the response when an event has many attendees
    if (parsed.data.status === 'cancelled') {
      const attendees = await db
        .select({ userId: eventAttendees.userId })
        .from(eventAttendees)
        .where(and(eq(eventAttendees.eventId, id), eq(eventAttendees.status, 'attending'), ne(eventAttendees.userId, user.sub)))

      for (const attendee of attendees) {
        void createNotification({
          userId: attendee.userId,
          type: 'event_cancelled',
          entityType: 'event',
          entityId: id,
        }).catch((e) => console.error('[createNotification event_cancelled]', e))
      }
    }

    await writeAuditLog({ userId: user.sub, userEmail: user.email, action: 'update', entity: 'events', entityId: id, ipAddress: ip })

    return NextResponse.json({ data: updated })
  } catch (err) {
    console.error('[PATCH /api/events/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})

// ─── DELETE /api/events/[id] — soft delete ───────────────────────────────────

export const DELETE = requireVerifiedAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const ip = getClientIp(req)

    const id = params.id
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const event = await db.query.events.findFirst({ where: and(eq(events.id, id), isNull(events.deletedAt)) })
    if (!event) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    if (event.organizerId !== user.sub) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })

    // Fetch attendees before delete so we know who to notify,
    // but perform the delete first — notifications fire after the point of no return.
    const attendees = await db
      .select({ userId: eventAttendees.userId })
      .from(eventAttendees)
      .where(and(eq(eventAttendees.eventId, id), eq(eventAttendees.status, 'attending'), ne(eventAttendees.userId, user.sub)))

    await db.update(events).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(events.id, id))
    await writeAuditLog({ userId: user.sub, userEmail: user.email, action: 'delete', entity: 'events', entityId: id, ipAddress: ip })

    for (const attendee of attendees) {
      void createNotification({
        userId: attendee.userId,
        type: 'event_cancelled',
        entityType: 'event',
        entityId: id,
      }).catch((e) => console.error('[createNotification event_deleted]', e))
    }

    return NextResponse.json({ data: { success: true } })
  } catch (err) {
    console.error('[DELETE /api/events/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
