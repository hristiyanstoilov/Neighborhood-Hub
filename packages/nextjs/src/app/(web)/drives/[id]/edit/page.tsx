import { redirect, notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { queryUserByRefreshToken } from '@/lib/queries/admin'
import { queryDriveById } from '@/lib/queries/drives'
import { uuidSchema } from '@/lib/schemas/skill'
import EditDriveForm from './edit-drive-form'

export const dynamic = 'force-dynamic'

export default async function EditDrivePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  if (!uuidSchema.safeParse(id).success) notFound()

  const cookieStore = await cookies()
  const refreshToken = cookieStore.get('refresh_token')?.value
  if (!refreshToken) redirect(`/login?next=/drives/${id}/edit`)

  const user = await queryUserByRefreshToken(refreshToken)
  if (!user) redirect(`/login?next=/drives/${id}/edit`)

  const drive = await queryDriveById(id)
  if (!drive) notFound()
  if (drive.organizerId !== user.id) notFound()

  const t = await getTranslations('drives')

  const driveData = {
    id:              drive.id,
    title:           drive.title,
    description:     drive.description,
    driveType:       drive.driveType,
    goalDescription: drive.goalDescription,
    goalAmount:      drive.goalAmount,
    currentAmount:   drive.currentAmount,
    dropOffAddress:  drive.dropOffAddress,
    deadline:        drive.deadline ? new Date(drive.deadline).toISOString() : null,
    imageUrl:        drive.imageUrl,
    status:          drive.status,
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">{t('edit_page_title')}</h1>
      <EditDriveForm drive={driveData} />
    </div>
  )
}
