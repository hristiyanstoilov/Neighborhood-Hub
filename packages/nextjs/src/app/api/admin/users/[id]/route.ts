import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/db'
import { users, skillRequests, toolReservations, foodReservations } from '@/db/schema'
import { eq, and, isNull, or, inArray, sql } from 'drizzle-orm'
import { apiRatelimit } from '@/lib/ratelimit'
import { getClientIp, requireAdmin } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { createNotification } from '@/lib/create-notification'
import { uuidSchema } from '@/lib/schemas/skill'

const patchSchema = z.object({
  action: z.enum(['lock', 'unlock', 'promote', 'demote', 'delete']),
})

// ─── PATCH /api/admin/users/[id] — perform admin action on a user ─────────────

export const PATCH = requireAdmin(async (req: NextRequest, { user, params }) => {
  try {
    const id = params.id
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    // Admin cannot act on themselves
    if (id === user.sub) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
    }

    const ip = getClientIp(req)
    const { success } = await apiRatelimit.limit(user.sub)
    if (!success) {
      return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })
    }

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const { action } = parsed.data

    const target = await db.query.users.findFirst({
      where: and(eq(users.id, id), isNull(users.deletedAt)),
    })
    if (!target) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const now = new Date()
    let update: Partial<typeof users.$inferInsert> = { updatedAt: now }

    if (action === 'lock') {
      const lockedUntil = new Date(now.getTime() + 24 * 60 * 60 * 1000) // 24h
      update = { ...update, lockedUntil }
    } else if (action === 'unlock') {
      update = { ...update, lockedUntil: null, failedLoginAttempts: 0 }
    } else if (action === 'promote') {
      if (target.role === 'admin') {
        return NextResponse.json({ error: 'ALREADY_ADMIN' }, { status: 422 })
      }
      update = { ...update, role: 'admin' }
    } else if (action === 'demote') {
      if (target.role !== 'admin') {
        return NextResponse.json({ error: 'NOT_ADMIN' }, { status: 422 })
      }
      // Atomic guard: UPDATE only succeeds if there is more than one admin after this one.
      // A read-count-then-update pattern would allow two concurrent demotions to both pass.
      const [demoted] = await db
        .update(users)
        .set({ role: 'user', updatedAt: now })
        .where(and(
          eq(users.id, id),
          eq(users.role, 'admin'),
          sql`(SELECT COUNT(*) FROM users WHERE role = 'admin' AND deleted_at IS NULL) > 1`,
        ))
        .returning({ id: users.id })
      if (!demoted) {
        return NextResponse.json({ error: 'CANNOT_DEMOTE_LAST_ADMIN' }, { status: 422 })
      }
      await writeAuditLog({
        userId: user.sub,
        userEmail: user.email,
        action: 'update',
        entity: 'users',
        entityId: id,
        metadata: { adminAction: 'demote', targetEmail: target.email },
        ipAddress: ip,
      })
      return NextResponse.json({ data: { ok: true } })
    } else if (action === 'delete') {
      // Cancel all pending reservations before soft-deleting — counterparties must be notified
      const [cancelledSkills, cancelledTools, cancelledFood] = await Promise.all([
        db.update(skillRequests)
          .set({ status: 'cancelled', cancelledById: user.sub, updatedAt: now })
          .where(and(
            or(eq(skillRequests.userFromId, id), eq(skillRequests.userToId, id)),
            inArray(skillRequests.status, ['pending', 'accepted'])
          ))
          .returning({ id: skillRequests.id, userFromId: skillRequests.userFromId, userToId: skillRequests.userToId }),
        db.update(toolReservations)
          .set({ status: 'cancelled', cancelledById: user.sub, updatedAt: now })
          .where(and(
            or(eq(toolReservations.borrowerId, id), eq(toolReservations.ownerId, id)),
            inArray(toolReservations.status, ['pending', 'approved'])
          ))
          .returning({ id: toolReservations.id, borrowerId: toolReservations.borrowerId, ownerId: toolReservations.ownerId }),
        db.update(foodReservations)
          .set({ status: 'cancelled', cancelledById: user.sub, updatedAt: now })
          .where(and(
            or(eq(foodReservations.requesterId, id), eq(foodReservations.ownerId, id)),
            inArray(foodReservations.status, ['pending', 'reserved'])
          ))
          .returning({ id: foodReservations.id, requesterId: foodReservations.requesterId, ownerId: foodReservations.ownerId }),
      ])
      update = { ...update, deletedAt: now }

      // Notify counterparties — deleted user's account is gone, notify the other party only
      for (const row of cancelledSkills) {
        const counterparty = row.userFromId === id ? row.userToId : row.userFromId
        void createNotification({ userId: counterparty, type: 'request_cancelled', entityType: 'skill_request', entityId: row.id })
          .catch((e) => console.error('[side-effect]', e))
      }
      for (const row of cancelledTools) {
        const counterparty = row.borrowerId === id ? row.ownerId : row.borrowerId
        void createNotification({ userId: counterparty, type: 'reservation_cancelled', entityType: 'tool_reservation', entityId: row.id })
          .catch((e) => console.error('[side-effect]', e))
      }
      for (const row of cancelledFood) {
        const counterparty = row.requesterId === id ? row.ownerId : row.requesterId
        void createNotification({ userId: counterparty, type: 'food_reservation_cancelled', entityType: 'food_reservation', entityId: row.id })
          .catch((e) => console.error('[side-effect]', e))
      }
    }

    await db.update(users).set(update).where(eq(users.id, id))

    await writeAuditLog({
      userId: user.sub,
      userEmail: user.email,
      action: action === 'delete' ? 'delete' : 'update',
      entity: 'users',
      entityId: id,
      metadata: { adminAction: action, targetEmail: target.email },
      ipAddress: ip,
    })

    return NextResponse.json({ data: { ok: true } })
  } catch (err) {
    console.error('[PATCH /api/admin/users/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
