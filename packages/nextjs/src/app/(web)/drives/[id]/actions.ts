'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { communityDrives, drivePledges } from '@/db/schema'
import { and, eq, isNull } from 'drizzle-orm'
import { apiRatelimit } from '@/lib/ratelimit'
import { createPledgeSchema } from '@/lib/schemas/drive'
import { uuidSchema } from '@/lib/schemas/skill'
import { queryUserPledge } from '@/lib/queries/drives'
import { isBlocked } from '@/lib/queries/blocks'
import { createNotification } from '@/lib/create-notification'
import { checkAndAwardBadges } from '@/lib/badges'
import { isUniqueViolation } from '@/lib/db-errors'
import { getActionUser } from '@/lib/action-auth'
import { DEMO_USER_EMAIL } from '@/lib/constants'

export type CreatePledgeState =
  | null
  | { ok: true; pledgeId: string; pledgeDescription: string }
  | { ok: false; error: string }

export type CancelPledgeState =
  | null
  | { ok: true }
  | { ok: false; error: string }

export async function createPledgeAction(
  driveId: string,
  prevState: CreatePledgeState,
  formData: FormData,
): Promise<CreatePledgeState> {
  try {
    const user = await getActionUser()
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }
    if (user.email.toLowerCase() === DEMO_USER_EMAIL) return { ok: false, error: 'DEMO_USER_READ_ONLY' }

    const { success } = await apiRatelimit.limit(user.id)
    if (!success) return { ok: false, error: 'TOO_MANY_REQUESTS' }

    const parsed = createPledgeSchema.safeParse({ pledgeDescription: formData.get('pledgeDescription') })
    if (!parsed.success) return { ok: false, error: 'VALIDATION_ERROR' }

    const drive = await db.query.communityDrives.findFirst({
      where: and(eq(communityDrives.id, driveId), isNull(communityDrives.deletedAt)),
    })
    if (!drive) return { ok: false, error: 'NOT_FOUND' }
    if (drive.status !== 'open') return { ok: false, error: 'DRIVE_NOT_OPEN' }
    if (drive.organizerId === user.id) return { ok: false, error: 'CANNOT_PLEDGE_OWN_DRIVE' }
    if (await isBlocked(user.id, drive.organizerId)) return { ok: false, error: 'BLOCKED' }

    const existing = await queryUserPledge(driveId, user.id)
    if (existing?.status === 'pledged') {
      return { ok: true, pledgeId: existing.id, pledgeDescription: existing.pledgeDescription }
    }

    if (existing) {
      const [updated] = await db
        .update(drivePledges)
        .set({ status: 'pledged', pledgeDescription: parsed.data.pledgeDescription, updatedAt: new Date() })
        .where(eq(drivePledges.id, existing.id))
        .returning()
      revalidatePath(`/drives/${driveId}`)
      return { ok: true, pledgeId: updated.id, pledgeDescription: updated.pledgeDescription }
    }

    let pledge: typeof drivePledges.$inferSelect
    try {
      const [inserted] = await db.insert(drivePledges).values({
        driveId,
        userId: user.id,
        pledgeDescription: parsed.data.pledgeDescription,
      }).returning()
      pledge = inserted
    } catch (err) {
      if (isUniqueViolation(err)) {
        const race = await queryUserPledge(driveId, user.id)
        if (race) return { ok: true, pledgeId: race.id, pledgeDescription: race.pledgeDescription }
      }
      throw err
    }

    void checkAndAwardBadges(user.id).catch((e) => console.error('[side-effect]', e))
    void createNotification({
      userId: drive.organizerId,
      type: 'drive_new_pledge',
      entityType: 'community_drive',
      entityId: driveId,
    }).catch((e) => console.error('[side-effect]', e))

    revalidatePath(`/drives/${driveId}`)
    return { ok: true, pledgeId: pledge.id, pledgeDescription: pledge.pledgeDescription }
  } catch (err) {
    console.error('[createPledgeAction]', err)
    return { ok: false, error: 'INTERNAL_ERROR' }
  }
}

export async function cancelPledgeAction(
  driveId: string,
  prevState: CancelPledgeState,
  formData: FormData,
): Promise<CancelPledgeState> {
  try {
    const user = await getActionUser()
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }
    if (user.email.toLowerCase() === DEMO_USER_EMAIL) return { ok: false, error: 'DEMO_USER_READ_ONLY' }

    const pledgeId = formData.get('pledgeId') as string | null
    if (!pledgeId || !uuidSchema.safeParse(pledgeId).success) return { ok: false, error: 'NOT_FOUND' }

    await db
      .update(drivePledges)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(and(eq(drivePledges.id, pledgeId), eq(drivePledges.userId, user.id)))

    revalidatePath(`/drives/${driveId}`)
    return { ok: true }
  } catch (err) {
    console.error('[cancelPledgeAction]', err)
    return { ok: false, error: 'INTERNAL_ERROR' }
  }
}
