'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { events, eventAttendees } from '@/db/schema'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { apiRatelimit } from '@/lib/ratelimit'
import { queryUserRsvp } from '@/services/events'
import { isBlocked } from '@/services/blocks'
import { createNotification } from '@/lib/create-notification'
import { awardPoints, checkAndAwardBadges } from '@/lib/badges'
import { EVENT_RSVP_POINTS, DEMO_USER_EMAIL } from '@/lib/constants'
import { getActionUser } from '@/lib/action-auth'
import { writeAuditLog } from '@/lib/audit'
import { uuidSchema } from '@/lib/schemas/skill'

export type RsvpActionState =
  | null
  | { ok: true; status: 'attending' | 'cancelled' }
  | { ok: false; error: string }

export async function rsvpAction(
  eventId: string,
  _prevState: RsvpActionState,
  _formData: FormData,
): Promise<RsvpActionState> {
  try {
    if (!uuidSchema.safeParse(eventId).success) return { ok: false, error: 'NOT_FOUND' }

    const user = await getActionUser()
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }
    if (user.email.toLowerCase() === DEMO_USER_EMAIL) return { ok: false, error: 'DEMO_USER_READ_ONLY' }

    const { success } = await apiRatelimit.limit(user.id)
    if (!success) return { ok: false, error: 'TOO_MANY_REQUESTS' }

    const event = await db.query.events.findFirst({
      where: and(eq(events.id, eventId), isNull(events.deletedAt)),
    })
    if (!event) return { ok: false, error: 'NOT_FOUND' }
    if (event.organizerId === user.id) return { ok: false, error: 'CANNOT_RSVP_OWN_EVENT' }
    if (event.status !== 'published') return { ok: false, error: 'EVENT_NOT_OPEN' }
    if (await isBlocked(user.id, event.organizerId)) return { ok: false, error: 'BLOCKED' }

    const existing = await queryUserRsvp(eventId, user.id)
    if (existing?.status === 'attending') {
      return { ok: true, status: 'attending' }
    }

    const capacityOk = event.maxCapacity !== null
      ? sql`(SELECT COUNT(*) FROM event_attendees WHERE event_id = ${eventId}::uuid AND status = 'attending') < ${event.maxCapacity}`
      : sql`TRUE`

    let attendee: typeof eventAttendees.$inferSelect | undefined

    if (existing) {
      const result = await db.execute<typeof eventAttendees.$inferSelect>(
        sql`UPDATE event_attendees SET status = 'attending' WHERE id = ${existing.id}::uuid AND (${capacityOk}) RETURNING *`
      )
      attendee = result.rows[0]
    } else {
      const result = await db.execute<typeof eventAttendees.$inferSelect>(
        sql`INSERT INTO event_attendees (event_id, user_id) SELECT ${eventId}::uuid, ${user.id}::uuid WHERE (${capacityOk}) RETURNING *`
      )
      attendee = result.rows[0]
    }

    if (!attendee) return { ok: false, error: 'EVENT_FULL' }

    const isNewRsvp = !existing
    if (isNewRsvp) {
      void awardPoints(user.id, EVENT_RSVP_POINTS)
        .then(() => checkAndAwardBadges(user.id))
        .catch((e) => console.error('[side-effect]', e))
    } else {
      void checkAndAwardBadges(user.id).catch((e) => console.error('[side-effect]', e))
    }

    if (isNewRsvp) {
      void createNotification({
        userId: event.organizerId,
        type: 'event_new_rsvp',
        entityType: 'event',
        entityId: eventId,
      }).catch((e) => console.error('[side-effect]', e))
    }
    void writeAuditLog({ userId: user.id, userEmail: user.email, action: isNewRsvp ? 'create' : 'update', entity: 'event_attendees', entityId: eventId }).catch((e) => console.error('[side-effect]', e))

    revalidatePath(`/events/${eventId}`)
    return { ok: true, status: 'attending' }
  } catch (err) {
    console.error('[rsvpAction]', err)
    return { ok: false, error: 'INTERNAL_ERROR' }
  }
}

export async function cancelRsvpAction(
  eventId: string,
  _prevState: RsvpActionState,
  _formData: FormData,
): Promise<RsvpActionState> {
  try {
    if (!uuidSchema.safeParse(eventId).success) return { ok: false, error: 'NOT_FOUND' }

    const user = await getActionUser()
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }
    if (user.email.toLowerCase() === DEMO_USER_EMAIL) return { ok: false, error: 'DEMO_USER_READ_ONLY' }

    const { success } = await apiRatelimit.limit(user.id)
    if (!success) return { ok: false, error: 'TOO_MANY_REQUESTS' }

    const [existing, event] = await Promise.all([
      queryUserRsvp(eventId, user.id),
      db.query.events.findFirst({ where: and(eq(events.id, eventId), isNull(events.deletedAt)) }),
    ])
    if (!existing || existing.status === 'cancelled') return { ok: false, error: 'NOT_FOUND' }

    const [updated] = await db
      .update(eventAttendees)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(and(eq(eventAttendees.id, existing.id), eq(eventAttendees.status, 'attending')))
      .returning()

    if (!updated) return { ok: false, error: 'NOT_FOUND' }

    if (event && event.organizerId !== user.id) {
      void createNotification({
        userId: event.organizerId,
        type: 'event_rsvp_cancelled',
        entityType: 'event_rsvp',
        entityId: eventId,
      }).catch((e) => console.error('[side-effect]', e))
    }
    void writeAuditLog({ userId: user.id, userEmail: user.email, action: 'update', entity: 'event_attendees', entityId: eventId }).catch((e) => console.error('[side-effect]', e))

    revalidatePath(`/events/${eventId}`)
    return { ok: true, status: 'cancelled' }
  } catch (err) {
    console.error('[cancelRsvpAction]', err)
    return { ok: false, error: 'INTERNAL_ERROR' }
  }
}
