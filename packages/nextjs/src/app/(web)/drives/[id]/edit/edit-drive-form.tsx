'use client'

import type { FormEvent } from 'react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { apiFetch } from '@/lib/api'
import { useToast } from '@/components/ui/toast'
import { ImageUpload } from '@/components/ui/image-upload'

interface DriveData {
  id:              string
  title:           string
  description:     string | null
  driveType:       string
  goalDescription: string | null
  goalAmount:      number | null
  currentAmount:   number | null
  dropOffAddress:  string | null
  deadline:        string | null
  imageUrl:        string | null
  status:          string
}

interface Props {
  drive: DriveData
}

function toDateInput(iso: string | null): string {
  if (!iso) return ''
  // Use UTC accessors — deadline is stored as midnight UTC; local-zone accessors
  // would shift the date by ±1 day for users in non-UTC timezones.
  const d = new Date(iso)
  const year  = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day   = String(d.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function EditDriveForm({ drive }: Props) {
  const router = useRouter()
  const t = useTranslations('drives')
  const tCommon = useTranslations('common')
  const { showToast } = useToast()

  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [imageUrl, setImageUrl]       = useState(drive.imageUrl ?? '')
  const [titleLength, setTitleLength] = useState(drive.title.length)
  const [goalAmount, setGoalAmount]   = useState(drive.goalAmount?.toString() ?? '')
  const [currentAmount, setCurrentAmount] = useState(drive.currentAmount?.toString() ?? '')

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const form = new FormData(e.currentTarget)
      const deadline = form.get('deadline') as string

      const body = {
        title:           form.get('title') as string,
        description:     (form.get('description') as string) || null,
        driveType:       form.get('driveType') as string,
        status:          form.get('status') as string,
        goalDescription: (form.get('goalDescription') as string) || null,
        goalAmount:      goalAmount ? parseInt(goalAmount, 10) : null,
        currentAmount:   currentAmount ? parseInt(currentAmount, 10) : null,
        dropOffAddress:  (form.get('dropOffAddress') as string) || null,
        deadline:        deadline ? new Date(deadline).toISOString() : null,
        imageUrl:        imageUrl || null,
      }

      const res = await apiFetch(`/api/drives/${drive.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const json = await res.json()

      if (!res.ok) {
        const msg: Record<string, string> = {
          UNAUTHORIZED:      t('errors.unauthorized'),
          FORBIDDEN:         t('errors.forbidden'),
          NOT_FOUND:         t('errors.not_found'),
          VALIDATION_ERROR:  t('errors.validation'),
          TOO_MANY_REQUESTS: t('errors.too_many_requests'),
        }
        setError(msg[json.error] ?? t('errors.unexpected'))
        return
      }

      showToast({ variant: 'success', title: t('toast_saved_title'), message: t('toast_saved_message') })
      router.push(`/drives/${drive.id}`)
    } catch {
      setError(t('errors.network'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      <form onSubmit={handleSubmit} className="space-y-5">

        <div>
          <label htmlFor="edit-drive-title" className="block text-sm font-medium text-gray-700 mb-1">
            {t('form_title_label')} <span className="text-red-500">*</span>
          </label>
          <input
            id="edit-drive-title"
            name="title"
            type="text"
            required
            minLength={3}
            maxLength={200}
            defaultValue={drive.title}
            onChange={(e) => setTitleLength(e.target.value.length)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <p className="text-xs text-gray-400 mt-1 text-right">{titleLength}/200</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="edit-drive-type" className="block text-sm font-medium text-gray-700 mb-1">
              {t('form_type_label')} <span className="text-red-500">*</span>
            </label>
            <select
              id="edit-drive-type"
              name="driveType"
              required
              defaultValue={drive.driveType}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
            >
              <option value="items">{t('type_items')}</option>
              <option value="food">{t('type_food')}</option>
              <option value="money">{t('type_money')}</option>
              <option value="volunteer">{t('type_volunteer')}</option>
              <option value="other">{t('type_other')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="edit-drive-status" className="block text-sm font-medium text-gray-700 mb-1">
              {t('form_status_label')}
            </label>
            <select
              id="edit-drive-status"
              name="status"
              defaultValue={drive.status}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
            >
              <option value="open">{t('status_open')}</option>
              <option value="completed">{tCommon('status.completed')}</option>
              <option value="cancelled">{tCommon('status.cancelled')}</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="edit-drive-description" className="block text-sm font-medium text-gray-700 mb-1">
            {t('form_desc_label')}
          </label>
          <textarea
            id="edit-drive-description"
            name="description"
            rows={4}
            maxLength={5000}
            defaultValue={drive.description ?? ''}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
            placeholder={t('form_desc_placeholder')}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('form_image_label')}</label>
          <ImageUpload value={imageUrl} onChange={setImageUrl} />
        </div>

        <div>
          <label htmlFor="edit-drive-goal" className="block text-sm font-medium text-gray-700 mb-1">
            {t('form_goal_label')} <span className="text-gray-400 font-normal">{t('form_goal_optional')}</span>
          </label>
          <input
            id="edit-drive-goal"
            name="goalDescription"
            type="text"
            maxLength={500}
            defaultValue={drive.goalDescription ?? ''}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            placeholder={t('form_goal_placeholder')}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="edit-drive-goal-amount" className="block text-sm font-medium text-gray-700 mb-1">
              {t('form_goal_amount_label')} <span className="text-gray-400 font-normal">{t('form_goal_amount_optional')}</span>
            </label>
            <input
              id="edit-drive-goal-amount"
              type="number"
              min={1}
              value={goalAmount}
              onChange={(e) => setGoalAmount(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder={t('form_goal_amount_placeholder')}
            />
          </div>
          <div>
            <label htmlFor="edit-drive-current-amount" className="block text-sm font-medium text-gray-700 mb-1">
              {t('form_current_amount_label')} <span className="text-gray-400 font-normal">{t('form_current_amount_optional')}</span>
            </label>
            <input
              id="edit-drive-current-amount"
              type="number"
              min={0}
              value={currentAmount}
              onChange={(e) => setCurrentAmount(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder={t('form_current_amount_placeholder')}
            />
          </div>
        </div>

        <div>
          <label htmlFor="edit-drive-address" className="block text-sm font-medium text-gray-700 mb-1">
            {t('form_dropoff_label')} <span className="text-gray-400 font-normal">{t('form_dropoff_optional')}</span>
          </label>
          <input
            id="edit-drive-address"
            name="dropOffAddress"
            type="text"
            maxLength={300}
            defaultValue={drive.dropOffAddress ?? ''}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            placeholder={t('form_dropoff_placeholder')}
          />
        </div>

        <div className="w-48">
          <label htmlFor="edit-drive-deadline" className="block text-sm font-medium text-gray-700 mb-1">
            {t('form_deadline_label')} <span className="text-gray-400 font-normal">{t('form_deadline_optional')}</span>
          </label>
          <input
            id="edit-drive-deadline"
            name="deadline"
            type="date"
            defaultValue={toDateInput(drive.deadline)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>

        {error && (
          <p role="alert" aria-live="assertive" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="bg-green-700 text-white px-5 py-2 rounded-md text-sm font-medium hover:bg-green-800 disabled:opacity-50 transition-colors"
          >
            {loading ? t('form_saving') : t('form_save')}
          </button>
          <button
            type="button"
            onClick={() => router.push(`/drives/${drive.id}`)}
            className="px-5 py-2 rounded-md text-sm font-medium text-gray-600 border border-gray-300 hover:bg-gray-50 transition-colors"
          >
            {tCommon('cancel')}
          </button>
        </div>
      </form>
    </div>
  )
}
