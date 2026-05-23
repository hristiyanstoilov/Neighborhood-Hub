import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { getTranslations, getLocale } from 'next-intl/server'
import { queryEventById, queryUserRsvp } from '@/services/events'
import { queryUserByRefreshToken } from '@/services/admin'
import RsvpButton from './rsvp-button'
import { FlagButton } from '@/components/ui/flag-button'
import { uuidSchema } from '@/lib/schemas/skill'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!uuidSchema.safeParse(id).success) return {}
  try {
    const event = await queryEventById(id)
    if (!event) return {}
    return {
      title: event.title,
      description: event.description ?? `Join this community event on Neighborhood Hub.`,
      openGraph: {
        title: event.title,
        description: event.description ?? `Join this community event on Neighborhood Hub.`,
        type: 'website',
        images: event.imageUrl ? [{ url: event.imageUrl }] : [],
      },
    }
  } catch { return {} }
}

function formatDate(d: Date, locale: string) {
  return new Date(d).toLocaleDateString(locale, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!uuidSchema.safeParse(id).success) notFound()
  const [t, locale] = await Promise.all([getTranslations('events'), getLocale()])

  let event = null
  let fetchError = false
  let currentUserId: string | null = null
  let rsvpStatus: 'attending' | 'cancelled' | null = null

  try {
    const cookieStore = await cookies()
    const refreshToken = cookieStore.get('refresh_token')?.value
    const [eventResult, user] = await Promise.all([
      queryEventById(id),
      refreshToken ? queryUserByRefreshToken(refreshToken) : Promise.resolve(null),
    ])
    event = eventResult
    currentUserId = user?.id ?? null

    if (event && currentUserId) {
      const rsvp = await queryUserRsvp(event.id, currentUserId)
      rsvpStatus = (rsvp?.status as 'attending' | 'cancelled' | null) ?? null
    }
  } catch {
    fetchError = true
  }

  if (!fetchError && !event) notFound()

  if (fetchError) {
    return (
      <div className="max-w-2xl">
        <Link href="/events" className="text-sm text-gray-500 hover:text-green-700 mb-6 inline-block">
          {t('back')}
        </Link>
        <div className="text-center py-24 text-gray-500">
          <p className="text-lg mb-2">{t('detail_error_title')}</p>
          <p className="text-sm">{t('detail_error_message')}</p>
        </div>
      </div>
    )
  }

  const isOrganizer = currentUserId === event!.organizerId

  return (
    <div className="max-w-2xl">
      <Link href="/events" className="text-sm text-gray-500 hover:text-green-700 mb-6 inline-block">
        {t('back')}
      </Link>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {event!.imageUrl && (
          <Image
            src={event!.imageUrl}
            alt={event!.title}
            width={1200}
            height={500}
            unoptimized
            className="w-full max-h-64 object-cover"
          />
        )}
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <h1 className="text-2xl font-bold leading-snug">{event!.title}</h1>
            <span className={`shrink-0 text-sm px-3 py-1 rounded-full font-medium ${
              event!.status === 'published'
                ? 'bg-green-100 text-green-700'
                : event!.status === 'cancelled'
                ? 'bg-red-100 text-red-600'
                : 'bg-gray-100 text-gray-500'
            }`}>
              {event!.status === 'published' ? t('status_upcoming') : event!.status}
            </span>
          </div>

          {event!.description && (
            <p className="text-gray-600 mb-6 leading-relaxed">{event!.description}</p>
          )}

          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm mb-6">
            <div>
              <dt className="text-gray-400 text-xs uppercase tracking-wide mb-0.5">{t('field_starts')}</dt>
              <dd className="font-medium">{formatDate(event!.startsAt, locale)}</dd>
            </div>
            {event!.endsAt && (
              <div>
                <dt className="text-gray-400 text-xs uppercase tracking-wide mb-0.5">{t('field_ends')}</dt>
                <dd className="font-medium">{formatDate(event!.endsAt, locale)}</dd>
              </div>
            )}
            {(event!.locationNeighborhood || event!.address) && (
              <div>
                <dt className="text-gray-400 text-xs uppercase tracking-wide mb-0.5">{t('field_location')}</dt>
                <dd className="font-medium">
                  {event!.locationNeighborhood
                    ? `${event!.locationNeighborhood}, ${event!.locationCity}`
                    : event!.address}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-gray-400 text-xs uppercase tracking-wide mb-0.5">{t('field_organised_by')}</dt>
              <dd className="font-medium">
                <Link href={`/users/${event!.organizerId}`} className="hover:text-green-700 hover:underline">
                  {event!.organizerName ?? 'Anonymous'}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-gray-400 text-xs uppercase tracking-wide mb-0.5">{t('field_attendees')}</dt>
              <dd className="font-medium">
                {event!.attendeeCount}
                {event!.maxCapacity ? ` / ${event!.maxCapacity}` : ''}
              </dd>
            </div>
          </dl>

          {isOrganizer && (
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs text-gray-400">{t('organizer_note')}</p>
              <Link
                href={`/events/${event!.id}/edit`}
                className="text-sm text-green-700 hover:underline font-medium"
              >
                {t('edit_link')}
              </Link>
            </div>
          )}

          <RsvpButton
            eventId={event!.id}
            organizerId={event!.organizerId}
            status={event!.status}
            userId={currentUserId}
            initialRsvpStatus={rsvpStatus}
          />

          {currentUserId && !isOrganizer && (
            <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end">
              <FlagButton entityType="event" entityId={event!.id} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
