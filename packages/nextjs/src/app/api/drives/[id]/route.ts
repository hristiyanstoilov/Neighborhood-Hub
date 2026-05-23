import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { communityDrives, drivePledges } from '@/db/schema'
import { and, eq, isNull } from 'drizzle-orm'
import { apiRatelimit } from '@/lib/ratelimit'
import { getClientIp, requireVerifiedAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { updateDriveSchema } from '@/lib/schemas/drive'
import { uuidSchema } from '@/lib/schemas/skill'
import { queryDriveById } from '@/services/drives'
import { createNotification } from '@/lib/create-notification'

type Ctx = { params: Promise<{ id: string }> }

// ─── GET /api/drives/[id] — public detail ───────────────────────────────────

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const ip = getClientIp(req)
    const { success } = await apiRatelimit.limit(ip)
    if (!success) return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })

    const { id } = await params
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const drive = await queryDriveById(id)
    if (!drive) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    return NextResponse.json({ data: drive })
  } catch (err) {
    console.error('[GET /api/drives/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
}

// ─── PATCH /api/drives/[id] — organizer edit / status change ─────────────────

export const PATCH = requireVerifiedAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const ip = getClientIp(req)

    const id = params.id
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const drive = await db.query.communityDrives.findFirst({
      where: and(eq(communityDrives.id, id), isNull(communityDrives.deletedAt)),
    })
    if (!drive) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    if (drive.organizerId !== user.sub) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = updateDriveSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const updates: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() }
    if (parsed.data.deadline) updates.deadline = new Date(parsed.data.deadline)

    const [updated] = await db.update(communityDrives).set(updates).where(eq(communityDrives.id, id)).returning()

    // Notify pledgers if drive is completed or cancelled
    if (parsed.data.status === 'completed' || parsed.data.status === 'cancelled') {
      const notifType = parsed.data.status === 'completed' ? 'drive_completed' : 'drive_cancelled'
      const pledgers = await db
        .select({ userId: drivePledges.userId })
        .from(drivePledges)
        .where(and(eq(drivePledges.driveId, id), eq(drivePledges.status, 'pledged')))

      for (const p of pledgers) {
        void createNotification({
          userId: p.userId,
          type: notifType,
          entityType: 'community_drive',
          entityId: id,
        }).catch((e) => console.error('[side-effect]', e))
      }
    }

    await writeAuditLog({ userId: user.sub, userEmail: user.email, action: 'update', entity: 'community_drives', entityId: id, ipAddress: ip })

    return NextResponse.json({ data: updated })
  } catch (err) {
    console.error('[PATCH /api/drives/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})

// ─── DELETE /api/drives/[id] — soft delete ───────────────────────────────────

export const DELETE = requireVerifiedAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const ip = getClientIp(req)

    const id = params.id
    if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    const drive = await db.query.communityDrives.findFirst({
      where: and(eq(communityDrives.id, id), isNull(communityDrives.deletedAt)),
    })
    if (!drive) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    if (drive.organizerId !== user.sub) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })

    const pledgers = await db
      .select({ userId: drivePledges.userId })
      .from(drivePledges)
      .where(and(eq(drivePledges.driveId, id), eq(drivePledges.status, 'pledged')))

    await db.update(communityDrives).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(communityDrives.id, id))

    for (const p of pledgers) {
      void createNotification({
        userId: p.userId,
        type: 'drive_deleted',
        entityType: 'community_drive',
        entityId: id,
      }).catch((e) => console.error('[side-effect]', e))
    }

    await writeAuditLog({ userId: user.sub, userEmail: user.email, action: 'delete', entity: 'community_drives', entityId: id, ipAddress: ip })

    return NextResponse.json({ data: { success: true } })
  } catch (err) {
    console.error('[DELETE /api/drives/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
