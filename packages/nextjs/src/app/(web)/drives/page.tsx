import { cookies } from 'next/headers'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { AppIcon, type AppIconName } from '@/components/ui/app-icon'
import { queryUserByRefreshToken } from '@/lib/queries/admin'
import { queryDrivesPage } from '@/lib/queries/drives'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Community Drives',
  description: 'Support local collection drives and help neighbors in need.',
}

const TYPE_ICONS: Record<string, AppIconName> = {
  items: 'reservations',
  food: 'food',
  money: 'target',
  volunteer: 'volunteer',
  other: 'pledge',
}

const TYPE_COLORS: Record<string, string> = {
  items: 'bg-blue-50 text-blue-700',
  food: 'bg-orange-50 text-orange-700',
  money: 'bg-yellow-50 text-yellow-700',
  volunteer: 'bg-emerald-50 text-emerald-700',
  other: 'bg-gray-100 text-gray-600',
}

function formatDeadline(deadline: Date | null) {
  if (!deadline) return null
  return new Date(deadline).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default async function DrivesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; driveType?: string; search?: string; page?: string }>
}) {
  const t = await getTranslations('drives')
  const tCommon = await getTranslations('common')
  const { status, driveType, search = '', page: rawPage } = await searchParams
  const page = Math.max(1, parseInt(rawPage ?? '1', 10) || 1)

  let drives: Awaited<ReturnType<typeof queryDrivesPage>>['drives'] = []
  let total = 0
  let isLoggedIn = false

  try {
    const cookieStore = await cookies()
    const refreshToken = cookieStore.get('refresh_token')?.value
    const [drivesResult, user] = await Promise.all([
      queryDrivesPage({ status: status ?? 'open', driveType, search: search || undefined, limit: 20, page }),
      refreshToken ? queryUserByRefreshToken(refreshToken) : Promise.resolve(null),
    ])
    drives = drivesResult.drives
    total = drivesResult.total
    isLoggedIn = !!user
  } catch {
    // show empty state
  }

  const totalPages = Math.max(1, Math.ceil(total / 20))
  const activeStatus = status ?? 'open'

  const buildHref = (overrides: Record<string, string | undefined>) => {
    const base: Record<string, string> = {
      status: activeStatus,
      ...(driveType ? { driveType } : {}),
      ...(search ? { search } : {}),
    }
    const merged = { ...base, ...overrides }
    const p = new URLSearchParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== undefined)) as Record<string, string>)
    return `/drives?${p.toString()}`
  }

  const statusLabels: Record<string, string> = {
    open:      t('status_open'),
    completed: tCommon('status.completed'),
    cancelled: tCommon('status.cancelled'),
  }

  const typeLabels: Record<string, string> = {
    items: t('type_items'),
    food:  t('type_food'),
    money: t('type_money'),
    volunteer: t('type_volunteer'),
    other: t('type_other'),
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {t('drives_count', { total })}
          </p>
        </div>
        {isLoggedIn && (
          <Link
            href="/drives/new"
            className="bg-green-700 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-green-800 active:scale-95 transition-all duration-75"
          >
            {t('start_drive')}
          </Link>
        )}
      </div>

      {/* Search */}
      <form method="GET" action="/drives" className="flex gap-2 mb-4">
        {status && <input type="hidden" name="status" value={status} />}
        {driveType && <input type="hidden" name="driveType" value={driveType} />}
        <input
          type="text"
          name="search"
          defaultValue={search}
          placeholder={t('search_placeholder')}
          className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-600"
        />
        <button
          type="submit"
          className="bg-green-700 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-green-800 active:scale-95 transition-all duration-75"
        >
          {tCommon('search')}
        </button>
        {search && (
          <Link
            href={buildHref({ search: undefined })}
            className="border border-gray-300 text-gray-600 px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-50"
          >
            {tCommon('clear')}
          </Link>
        )}
      </form>

      <div className="flex gap-2 mb-3 flex-wrap">
        {(['open', 'completed', 'cancelled'] as const).map((s) => (
          <Link
            key={s}
            href={buildHref({ status: s, page: undefined })}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
              activeStatus === s
                ? 'bg-green-700 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {statusLabels[s]}
          </Link>
        ))}
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        <Link
          href={buildHref({ driveType: undefined, page: undefined })}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
            !driveType ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          }`}
        >
          {t('all_types')}
        </Link>
        {(['items', 'food', 'money', 'volunteer', 'other'] as const).map((type) => (
          <Link
            key={type}
            href={buildHref({ driveType: type, page: undefined })}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              driveType === type ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <AppIcon name={TYPE_ICONS[type]} size={12} />
              <span>{typeLabels[type]}</span>
            </span>
          </Link>
        ))}
      </div>

      {drives.length === 0 ? (
        <div className="text-center py-24 text-gray-500">
          <p className="text-lg mb-1">{t('empty_title')}</p>
          {isLoggedIn ? (
            <Link href="/drives/new" className="text-sm text-green-700 hover:underline">
              {t('start_first')}
            </Link>
          ) : (
            <Link href="/login?next=/drives/new" className="text-sm text-green-700 hover:underline">
              {t('login_to_start')}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {drives.map((drive) => (
            <Link
              key={drive.id}
              href={`/drives/${drive.id}`}
              className="block bg-white rounded-lg border border-gray-200 p-5 hover:border-green-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <h2 className="font-semibold text-gray-900 leading-snug line-clamp-2">{drive.title}</h2>
                <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[drive.driveType] ?? 'bg-gray-100 text-gray-600'}`}>
                  <span className="inline-flex items-center gap-1">
                    <AppIcon name={TYPE_ICONS[drive.driveType] ?? 'drives'} size={12} />
                    <span>{typeLabels[drive.driveType] ?? drive.driveType}</span>
                  </span>
                </span>
              </div>

              {drive.description && (
                <p className="text-sm text-gray-600 line-clamp-2 mb-3">{drive.description}</p>
              )}

              {drive.goalDescription && (
                <p className="text-xs text-gray-500 mb-2 italic">{drive.goalDescription}</p>
              )}

              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>{t('by_organizer', { name: drive.organizerName ?? t('anonymous') })}</span>
                <div className="flex items-center gap-3">
                  {drive.deadline && <span>{t('deadline_label', { date: formatDeadline(drive.deadline)! })}</span>}
                  <span className={`px-2 py-0.5 rounded-full ${
                    drive.status === 'open'
                      ? 'bg-green-100 text-green-700'
                      : drive.status === 'cancelled'
                        ? 'bg-red-100 text-red-600'
                        : 'bg-gray-100 text-gray-500'
                  }`}>
                    {statusLabels[drive.status] ?? drive.status}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          {page > 1 && (
            <Link
              href={buildHref({ page: String(page - 1) })}
              className="px-4 py-2 text-sm rounded-md border border-gray-200 hover:bg-gray-50"
            >
              {t('prev')}
            </Link>
          )}
          <span className="px-4 py-2 text-sm text-gray-500">
            {t('page_of', { page, total: totalPages })}
          </span>
          {page < totalPages && (
            <Link
              href={buildHref({ page: String(page + 1) })}
              className="px-4 py-2 text-sm rounded-md border border-gray-200 hover:bg-gray-50"
            >
              {t('next')}
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
