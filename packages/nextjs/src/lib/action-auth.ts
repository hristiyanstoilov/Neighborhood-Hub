import { cookies } from 'next/headers'
import { db } from '@/db'
import { refreshTokens, users } from '@/db/schema'
import { and, eq, gt, isNull } from 'drizzle-orm'

export async function getActionUser() {
  const cookieStore = await cookies()
  const token = cookieStore.get('refresh_token')?.value
  if (!token) return null
  const now = new Date()
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      lockedUntil: users.lockedUntil,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(refreshTokens)
    .innerJoin(users, eq(users.id, refreshTokens.userId))
    .where(
      and(
        eq(refreshTokens.token, token),
        eq(refreshTokens.isRevoked, false),
        gt(refreshTokens.expiresAt, now),
        isNull(users.deletedAt),
      )
    )
    .limit(1)
  if (!row) return null
  if (row.lockedUntil && row.lockedUntil > now) return null
  if (!row.emailVerifiedAt) return null
  return { id: row.id, email: row.email }
}
