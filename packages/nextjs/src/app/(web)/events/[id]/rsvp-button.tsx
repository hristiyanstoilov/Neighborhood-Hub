'use client'

import { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useToast } from '@/components/ui/toast'
import { rsvpAction, cancelRsvpAction } from './actions'

interface Props {
  eventId: string
  organizerId: string
  status: string
  userId: string | null
  initialRsvpStatus: 'attending' | 'cancelled' | null
}

export default function RsvpButton({ eventId, organizerId, status, userId, initialRsvpStatus }: Props) {
  const { showToast } = useToast()
  const t = useTranslations('events')
  const tCommon = useTranslations('common')

  const [rsvpStatus, setRsvpStatus] = useState(initialRsvpStatus)

  const [rsvpState, rsvpFormAction, isRsvping] = useActionState(
    rsvpAction.bind(null, eventId),
    null,
  )
  const [cancelState, cancelFormAction, isCancelling] = useActionState(
    cancelRsvpAction.bind(null, eventId),
    null,
  )

  useEffect(() => {
    if (rsvpState?.ok === true) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRsvpStatus('attending')
      showToast({ variant: 'success', title: t('rsvp_success_title'), message: t('rsvp_success_message') })
    } else if (rsvpState?.ok === false) {
      const msg: Record<string, string> = {
        EVENT_FULL:          t('errors.event_full'),
        EVENT_NOT_OPEN:      t('errors.event_not_open'),
        BLOCKED:             t('errors.blocked'),
        TOO_MANY_REQUESTS:   t('errors.too_many_requests'),
        DEMO_USER_READ_ONLY: t('errors.demo_read_only'),
      }
      showToast({ variant: 'error', title: t('rsvp_failed_title'), message: msg[rsvpState.error] ?? t('errors.unexpected') })
    }
  }, [rsvpState, showToast, t])

  useEffect(() => {
    if (cancelState?.ok === true) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRsvpStatus('cancelled')
      showToast({ variant: 'success', title: t('rsvp_cancelled_title'), message: t('rsvp_cancelled_message') })
    } else if (cancelState?.ok === false) {
      showToast({ variant: 'error', title: tCommon('error'), message: t('errors.unexpected') })
    }
  }, [cancelState, showToast, t, tCommon])

  if (!userId) {
    return (
      <Link
        href={`/login?next=/events/${eventId}`}
        className="block w-full text-center bg-emerald-600 text-white rounded-md py-2.5 text-sm font-medium hover:bg-emerald-700 transition-colors"
      >
        {t('login_to_rsvp')}
      </Link>
    )
  }

  if (userId === organizerId) {
    return <p className="text-center text-sm text-gray-400 py-2">{t('you_are_organizer')}</p>
  }

  if (status === 'cancelled') {
    return <p className="text-center text-sm text-gray-400 py-2">{t('event_cancelled')}</p>
  }

  if (status === 'completed') {
    return <p className="text-center text-sm text-gray-400 py-2">{t('event_completed')}</p>
  }

  if (rsvpStatus === 'attending') {
    return (
      <div className="space-y-2">
        <p className="text-center text-sm font-medium text-green-700 py-1">{t('attending')}</p>
        <form action={cancelFormAction}>
          <button
            type="submit"
            disabled={isCancelling}
            className="w-full border border-gray-300 text-gray-600 rounded-md py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 active:scale-95 transition-all duration-75"
          >
            {isCancelling ? t('cancelling') : t('cancel_rsvp')}
          </button>
        </form>
      </div>
    )
  }

  return (
    <form action={rsvpFormAction}>
      <button
        type="submit"
        disabled={isRsvping}
        className="w-full bg-emerald-600 text-white rounded-md py-2.5 text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 active:scale-95 transition-all duration-75"
      >
        {isRsvping ? t('saving') : rsvpStatus === 'cancelled' ? t('re_rsvp_btn') : t('rsvp_btn')}
      </button>
    </form>
  )
}
