import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { db } from '@/db'
import { users, refreshTokens, skillRequests, toolReservations, foodReservations } from '@/db/schema'
import { and, eq, inArray, or } from 'drizzle-orm'
import { getClientIp, requireAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { createNotification } from '@/lib/create-notification'

const deleteAccountSchema = z.object({
  password: z.string().min(1),
})

// ─── DELETE /api/account — permanently soft-delete the current user's account ─

export const DELETE = requireAuthWithRateLimit(async (req: NextRequest, { user }) => {
  try {
    const ip = getClientIp(req)

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = deleteAccountSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const dbUser = await db.query.users.findFirst({ where: eq(users.id, user.sub) })
    if (!dbUser || dbUser.deletedAt) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const passwordMatch = await bcrypt.compare(parsed.data.password, dbUser.passwordHash)
    if (!passwordMatch) {
      return NextResponse.json({ error: 'INVALID_PASSWORD' }, { status: 403 })
    }

    const now = new Date()

    // Cancel pending/active reservations BEFORE soft-delete — if these fail the
    // user still exists and can retry; reversing the order would leave counterparties
    // with unreachable pending slots after the account is gone.
    const cancelledSkills = await db.update(skillRequests)
      .set({ status: 'cancelled', cancelledById: user.sub, updatedAt: now })
      .where(and(
        or(eq(skillRequests.userFromId, user.sub), eq(skillRequests.userToId, user.sub)),
        inArray(skillRequests.status, ['pending', 'accepted'])
      ))
      .returning({ id: skillRequests.id, userFromId: skillRequests.userFromId, userToId: skillRequests.userToId })

    const cancelledTools = await db.update(toolReservations)
      .set({ status: 'cancelled', cancelledById: user.sub, updatedAt: now })
      .where(and(
        or(eq(toolReservations.borrowerId, user.sub), eq(toolReservations.ownerId, user.sub)),
        inArray(toolReservations.status, ['pending', 'approved'])
      ))
      .returning({ id: toolReservations.id, ownerId: toolReservations.ownerId, borrowerId: toolReservations.borrowerId })

    const cancelledFood = await db.update(foodReservations)
      .set({ status: 'cancelled', cancelledById: user.sub, updatedAt: now })
      .where(and(
        or(eq(foodReservations.requesterId, user.sub), eq(foodReservations.ownerId, user.sub)),
        inArray(foodReservations.status, ['pending', 'reserved'])
      ))
      .returning({ id: foodReservations.id, ownerId: foodReservations.ownerId, requesterId: foodReservations.requesterId })

    for (const sr of cancelledSkills) {
      const counterparty = sr.userFromId === user.sub ? sr.userToId : sr.userFromId
      void createNotification({ userId: counterparty, type: 'request_cancelled', entityType: 'skill_request', entityId: sr.id }).catch((e) => console.error('[side-effect]', e))
    }
    for (const tr of cancelledTools) {
      const counterparty = tr.borrowerId === user.sub ? tr.ownerId : tr.borrowerId
      void createNotification({ userId: counterparty, type: 'reservation_cancelled', entityType: 'tool_reservation', entityId: tr.id }).catch((e) => console.error('[side-effect]', e))
    }
    for (const fr of cancelledFood) {
      const counterparty = fr.requesterId === user.sub ? fr.ownerId : fr.requesterId
      void createNotification({ userId: counterparty, type: 'food_reservation_cancelled', entityType: 'food_reservation', entityId: fr.id }).catch((e) => console.error('[side-effect]', e))
    }

    // Soft-delete + revoke tokens last — point of no return
    await db.update(users).set({ deletedAt: now, updatedAt: now }).where(eq(users.id, user.sub))
    await db.delete(refreshTokens).where(eq(refreshTokens.userId, user.sub))

    await writeAuditLog({
      userId:    user.sub,
      userEmail: user.email,
      action:    'delete',
      entity:    'users',
      entityId:  user.sub,
      ipAddress: ip,
    })

    return NextResponse.json({ data: { deleted: true } })
  } catch (err) {
    console.error('[DELETE /api/account]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
