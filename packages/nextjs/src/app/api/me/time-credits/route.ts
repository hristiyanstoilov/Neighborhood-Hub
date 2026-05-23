import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { skillRequests } from '@/db/schema'
import { and, count, eq } from 'drizzle-orm'
import { requireAuthWithRateLimit } from '@/lib/middleware'

// ─── GET /api/me/time-credits — count of completed skill exchanges as teacher/learner ─

export const GET = requireAuthWithRateLimit(async (_req: NextRequest, { user }) => {
  try {
    const [taughtRows, receivedRows] = await Promise.all([
      db.select({ total: count() }).from(skillRequests)
        .where(and(eq(skillRequests.userToId, user.sub), eq(skillRequests.status, 'completed'))),
      db.select({ total: count() }).from(skillRequests)
        .where(and(eq(skillRequests.userFromId, user.sub), eq(skillRequests.status, 'completed'))),
    ])

    return NextResponse.json({
      data: {
        taught:   taughtRows[0]?.total ?? 0,
        received: receivedRows[0]?.total ?? 0,
      },
    })
  } catch (err) {
    console.error('[GET /api/me/time-credits]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
