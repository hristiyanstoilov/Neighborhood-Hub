'use client'

import { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { usePostHog } from 'posthog-js/react'
import { useToast } from '@/components/ui/toast'
import { createPledgeAction, cancelPledgeAction } from './actions'
import type { CreatePledgeState, CancelPledgeState } from './actions'

interface Pledge {
  id: string
  userId: string
  pledgeDescription: string
  status: string
  createdAt: Date
  userName: string | null
}

interface Props {
  driveId: string
  driveStatus: string
  userId: string | null
  isOrganizer: boolean
  initialPledge: { id: string; status: string; pledgeDescription: string } | null
  pledges: Pledge[]
}

export default function PledgeSection({
  driveId,
  driveStatus,
  userId,
  isOrganizer,
  initialPledge,
  pledges,
}: Props) {
  const posthog = usePostHog()
  const { showToast } = useToast()
  const t = useTranslations('drives')

  // Seed from server render; updated optimistically by action effects
  const [activePledge, setActivePledge] = useState(
    initialPledge?.status === 'pledged'
      ? { id: initialPledge.id, pledgeDescription: initialPledge.pledgeDescription }
      : null
  )

  // Initial state is always null so useEffect never fires on first render
  const [createState, pledgeFormAction, isPledging] = useActionState<CreatePledgeState, FormData>(
    createPledgeAction.bind(null, driveId),
    null,
  )
  const [cancelState, cancelFormAction, isCancelling] = useActionState<CancelPledgeState, FormData>(
    cancelPledgeAction.bind(null, driveId),
    null,
  )

  // Only fires when the user actually submits the form (state changes from null)
  useEffect(() => {
    if (createState?.ok === true) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActivePledge({ id: createState.pledgeId, pledgeDescription: createState.pledgeDescription })
      showToast({ variant: 'success', title: t('pledge_success_title'), message: t('pledge_success_message') })
      posthog?.capture('drive_pledged', {})
    }
  }, [createState, showToast, t, posthog])

  useEffect(() => {
    if (cancelState?.ok === true) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActivePledge(null)
      showToast({ variant: 'success', title: t('pledge_cancelled_title'), message: t('pledge_cancelled_message') })
    } else if (cancelState?.ok === false) {
      showToast({ variant: 'error', title: t('errors.unexpected'), message: t('errors.network') })
    }
  }, [cancelState, showToast, t])

  const isOpen = driveStatus === 'open'
  const createError = createState?.ok === false ? createState.error : null

  const errorMessage: Record<string, string> = {
    DRIVE_NOT_OPEN:          t('errors.drive_not_open'),
    CANNOT_PLEDGE_OWN_DRIVE: t('errors.cannot_pledge_own'),
    BLOCKED:                 t('errors.blocked'),
    TOO_MANY_REQUESTS:       t('errors.too_many_requests'),
    VALIDATION_ERROR:        t('errors.description_required'),
    DEMO_USER_READ_ONLY:     t('errors.demo_read_only'),
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Pledge list */}
      {pledges.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-700 mb-3">
            {t('pledges_count', { count: pledges.filter(p => p.status !== 'cancelled').length })}
          </h2>
          <ul className="space-y-2">
            {pledges.map((p) => (
              <li
                key={p.id}
                className={`text-sm px-3 py-2 rounded-md border ${
                  p.status === 'fulfilled'
                    ? 'bg-green-50 border-green-200'
                    : p.status === 'cancelled'
                    ? 'bg-gray-50 border-gray-100 text-gray-400 line-through'
                    : 'bg-white border-gray-200'
                }`}
              >
                <span className="font-medium">{p.userName ?? t('anonymous')}</span>
                {' — '}
                {p.pledgeDescription}
                {p.status === 'fulfilled' && (
                  <span className="ml-2 text-xs text-green-600 font-medium">{t('pledge_fulfilled')}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* CTA / form */}
      {!userId && (
        <Link
          href={`/login?next=/drives/${driveId}`}
          className="block w-full text-center bg-green-700 text-white rounded-md py-2.5 text-sm font-medium hover:bg-green-800 transition-colors"
        >
          {t('login_to_pledge')}
        </Link>
      )}

      {userId && isOrganizer && (
        <p className="text-center text-sm text-gray-400 py-2">{t('you_are_organizer')}</p>
      )}

      {userId && !isOrganizer && !isOpen && (
        <p className="text-center text-sm text-gray-400 py-2">{t('drive_closed')}</p>
      )}

      {userId && !isOrganizer && isOpen && (
        <>
          {activePledge ? (
            <div className="space-y-2">
              <div className="bg-green-50 border border-green-200 rounded-md px-4 py-3 text-sm">
                <p className="font-medium text-green-800 mb-0.5">{t('your_pledge')}</p>
                <p className="text-green-700">{activePledge.pledgeDescription}</p>
              </div>
              <form action={cancelFormAction}>
                <input type="hidden" name="pledgeId" value={activePledge.id} />
                <button
                  type="submit"
                  disabled={isCancelling}
                  className="w-full border border-gray-300 text-gray-600 rounded-md py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 active:scale-95 transition-all duration-75"
                >
                  {isCancelling ? t('cancelling') : t('cancel_pledge')}
                </button>
              </form>
            </div>
          ) : (
            <form action={pledgeFormAction} className="space-y-3">
              <div>
                <label htmlFor="pledge-desc" className="block text-sm font-medium text-gray-700 mb-1">
                  {initialPledge?.status === 'cancelled' ? t('update_pledge_label') : t('make_pledge_label')}
                </label>
                <textarea
                  id="pledge-desc"
                  name="pledgeDescription"
                  rows={2}
                  maxLength={500}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
                  placeholder={t('pledge_placeholder')}
                />
              </div>
              {createError && (
                <p role="alert" className="text-sm text-red-600">
                  {errorMessage[createError] ?? t('errors.unexpected')}
                </p>
              )}
              <button
                type="submit"
                disabled={isPledging}
                className="w-full bg-green-700 text-white rounded-md py-2.5 text-sm font-medium hover:bg-green-800 disabled:opacity-50 active:scale-95 transition-all duration-75"
              >
                {isPledging ? t('saving') : t('pledge_btn')}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  )
}
