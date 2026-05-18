import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { db } from '@/db'
import { users, refreshTokens } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { getClientIp, requireAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'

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

    // Soft-delete: mark account as deleted and revoke all refresh tokens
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
