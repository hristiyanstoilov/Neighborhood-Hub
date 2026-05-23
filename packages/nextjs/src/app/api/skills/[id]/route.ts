import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { skills, skillRequests, profiles, categories, locations } from '@/db/schema'
import { eq, and, inArray, isNull } from 'drizzle-orm'
import { apiRatelimit } from '@/lib/ratelimit'
import { getClientIp, requireAuthWithRateLimit } from '@/lib/middleware'
import { writeAuditLog } from '@/lib/audit'
import { updateSkillSchema, uuidSchema } from '@/lib/schemas/skill'
import { querySkillById } from '@/services/skills'
import { createNotification } from '@/lib/create-notification'

type Params = { params: Promise<{ id: string }> }

// ─── GET /api/skills/[id] — public detail ────────────────────────────────────

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const ip = getClientIp(req)
    const { success } = await apiRatelimit.limit(ip)
    if (!success) return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })

    const { id } = await params
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const row = await querySkillById(id)
    if (!row) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    return NextResponse.json({ data: row })
  } catch (err) {
    console.error('[GET /api/skills/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
}

// ─── PUT /api/skills/[id] — update (owner only) ───────────────────────────────

export const PUT = requireAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const id = params.id
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const ip = getClientIp(req)

    const body = await req.json().catch(() => null)
    if (body === null) return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
    const parsed = updateSkillSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.issues }, { status: 400 })
    }

    const existing = await db.query.skills.findFirst({
      where: and(eq(skills.id, id), eq(skills.ownerId, user.sub), isNull(skills.deletedAt)),
    })
    if (!existing) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const { categoryId, locationId } = parsed.data

    if (categoryId) {
      const cat = await db.query.categories.findFirst({ where: eq(categories.id, categoryId) })
      if (!cat) return NextResponse.json({ error: 'CATEGORY_NOT_FOUND' }, { status: 400 })
    }
    if (locationId) {
      const loc = await db.query.locations.findFirst({ where: eq(locations.id, locationId) })
      if (!loc) return NextResponse.json({ error: 'LOCATION_NOT_FOUND' }, { status: 400 })
    }

    const [updated] = await db
      .update(skills)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(eq(skills.id, id), eq(skills.ownerId, user.sub), isNull(skills.deletedAt)))
      .returning()

    await writeAuditLog({
      userId: user.sub,
      userEmail: user.email,
      action: 'update',
      entity: 'skills',
      entityId: id,
      ipAddress: ip,
    })

    return NextResponse.json({ data: updated })
  } catch (err) {
    console.error('[PUT /api/skills/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})

// ─── DELETE /api/skills/[id] — soft delete (owner only) ──────────────────────

export const DELETE = requireAuthWithRateLimit(async (req: NextRequest, { user, params }) => {
  try {
    const id = params.id
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const ip = getClientIp(req)

    const existing = await db.query.skills.findFirst({
      where: and(eq(skills.id, id), eq(skills.ownerId, user.sub), isNull(skills.deletedAt)),
    })
    if (!existing) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    // Fetch active requesters before soft-deleting so we can notify them
    const activeRequests = await db
      .select({ id: skillRequests.id, userFromId: skillRequests.userFromId })
      .from(skillRequests)
      .where(and(
        eq(skillRequests.skillId, id),
        inArray(skillRequests.status, ['pending', 'accepted']),
      ))

    await db
      .update(skills)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(skills.id, id), eq(skills.ownerId, user.sub), isNull(skills.deletedAt)))

    if (activeRequests.length > 0) {
      await db
        .update(skillRequests)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(and(
          eq(skillRequests.skillId, id),
          inArray(skillRequests.status, ['pending', 'accepted']),
        ))

      for (const r of activeRequests) {
        void createNotification({
          userId: r.userFromId,
          type: 'request_cancelled',
          entityType: 'skill_request',
          entityId: r.id,
        }).catch((e) => console.error('[side-effect]', e))
      }
    }

    await writeAuditLog({
      userId: user.sub,
      userEmail: user.email,
      action: 'delete',
      entity: 'skills',
      entityId: id,
      ipAddress: ip,
    })

    return NextResponse.json({ data: { message: 'Skill deleted.' } })
  } catch (err) {
    console.error('[DELETE /api/skills/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
