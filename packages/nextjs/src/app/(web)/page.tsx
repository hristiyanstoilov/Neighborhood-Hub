import Link from 'next/link'
import Image from 'next/image'
import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { queryUserByRefreshToken } from '@/lib/queries/admin'
import { querySkills } from '@/lib/queries/skills'
import { queryRadarLocations } from '@/lib/queries/locations'
import { db } from '@/db'
import { events, foodShares, skillRequests, skills, tools } from '@/db/schema'
import { and, count, eq, isNull, or, sql } from 'drizzle-orm'
import { FeaturesSection } from '@/components/landing/features-section'
import { HowItWorks } from '@/components/landing/how-it-works'
import { AppIcon, type AppIconName } from '@/components/ui/app-icon'
import { OnboardingBanner } from '@/components/onboarding-banner'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Neighborhood Hub — Share Skills, Tools & Time',
  description: 'Connect with your neighbors to share skills, borrow tools, join events, share food, and support community drives.',
  openGraph: {
    title: 'Neighborhood Hub — Share Skills, Tools & Time',
    description: 'Connect with your neighbors to share skills, borrow tools, join events, share food, and support community drives.',
    type: 'website',
    url: 'https://neighborhoodhub.net',
  },
}

type SkillPreview = {
  id: string
  title: string
  description: string | null
  status: string
  imageUrl: string | null
  ownerName: string | null
  categoryLabel: string | null
  locationNeighborhood: string | null
  locationCity: string | null
  availableHours: number | null
}

export default async function HomePage() {
  const t = await getTranslations('landing')
  const tMod = await getTranslations('modules')
  const tCommon = await getTranslations('common')
  const cookieStore = await cookies()
  const refreshToken = cookieStore.get('refresh_token')?.value
  const user = refreshToken ? await queryUserByRefreshToken(refreshToken) : null

  // Fetch stats + preview skills + radar in parallel
  let skillCount = 0
  let toolCount = 0
  let eventCount = 0
  let recentSkills: SkillPreview[] = []
  let radarLocations: { id: string; neighborhood: string; city: string; skillCount: number }[] = []

  try {
    const [skillCountResult, toolCountResult, eventCountResult, skillRows, radarRows] = await Promise.all([
      db.select({ count: count() }).from(skills).where(isNull(skills.deletedAt)),
      db.select({ count: count() }).from(tools).where(isNull(tools.deletedAt)),
      db.select({ count: count() }).from(events).where(isNull(events.deletedAt)),
      querySkills({ limit: 6 }),
      queryRadarLocations(),
    ])
    skillCount = skillCountResult[0]?.count ?? 0
    toolCount = toolCountResult[0]?.count ?? 0
    eventCount = eventCountResult[0]?.count ?? 0
    recentSkills = skillRows
    radarLocations = radarRows
  } catch {
    // non-critical — page still renders without stats
  }

  if (!user) {
    // ── Guest landing page ────────────────────────────────────────────────────
    return (
      <div>
        {/* Hero — two-column on desktop, stacked on mobile */}
        <div className="py-16 sm:py-20">
          <div className="flex flex-col-reverse items-center gap-10 sm:flex-row sm:items-center">
            {/* Left: text + CTAs */}
            <div className="flex-1 text-center sm:text-left">
              <h1 className="text-4xl font-bold text-gray-900 mb-4 leading-tight">
                {t('hero_title')}
              </h1>
              <p className="text-lg text-gray-500 mb-8 max-w-md">
                {t('hero_subtitle')}
              </p>
              <div className="flex gap-3 justify-center sm:justify-start">
                <Link href="/register" className="bg-green-700 text-white px-6 py-3 rounded-lg font-medium hover:bg-green-800 transition-colors">{t('cta_start')}</Link>
                <Link href="/skills" className="px-6 py-3 rounded-lg font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors">{t('cta_browse')}</Link>
              </div>
              <div className="mt-8 flex flex-wrap justify-center sm:justify-start gap-x-6 gap-y-2 text-sm text-gray-500">
                <span><strong className="text-gray-900 font-semibold">{skillCount}</strong> {t('social_proof_skills', { count: skillCount })}</span>
                <span><strong className="text-gray-900 font-semibold">{toolCount}</strong> {t('social_proof_tools', { count: toolCount })}</span>
                <span><strong className="text-gray-900 font-semibold">{eventCount}</strong> {t('social_proof_events', { count: eventCount })}</span>
                <span><strong className="text-gray-900 font-semibold">{radarLocations.length}</strong> {t('social_proof_neighborhoods', { count: radarLocations.length })}</span>
              </div>
            </div>

            {/* Right: neighborhood illustration */}
            <div className="flex-1 flex justify-center max-w-xs sm:max-w-none">
              <svg viewBox="0 0 420 260" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="w-full max-w-sm">
                <circle cx="210" cy="130" r="120" fill="#f0fdf4"/>
                <ellipse cx="210" cy="212" rx="148" ry="10" fill="#dcfce7"/>
                {/* House Left */}
                <rect x="50" y="145" width="72" height="62" rx="3" fill="#bbf7d0"/>
                <polygon points="40,145 132,145 86,100" fill="#86efac"/>
                <rect x="75" y="166" width="16" height="28" rx="2" fill="#15803d"/>
                <rect x="100" y="159" width="12" height="12" rx="1" fill="#a7f3d0"/>
                {/* House Center */}
                <rect x="162" y="125" width="90" height="82" rx="3" fill="#bbf7d0"/>
                <polygon points="150,125 262,125 206,72" fill="#86efac"/>
                <rect x="224" y="74" width="11" height="22" rx="2" fill="#a7f3d0"/>
                <rect x="193" y="152" width="20" height="40" rx="2" fill="#15803d"/>
                <rect x="170" y="146" width="14" height="14" rx="2" fill="#a7f3d0"/>
                <rect x="230" y="146" width="14" height="14" rx="2" fill="#a7f3d0"/>
                {/* House Right */}
                <rect x="296" y="145" width="72" height="62" rx="3" fill="#bbf7d0"/>
                <polygon points="286,145 378,145 332,100" fill="#86efac"/>
                <rect x="325" y="166" width="16" height="28" rx="2" fill="#15803d"/>
                <rect x="300" y="159" width="12" height="12" rx="1" fill="#a7f3d0"/>
                {/* Connection lines between houses */}
                <line x1="122" y1="162" x2="162" y2="150" stroke="#15803d" strokeWidth="1.5" strokeDasharray="5,4" opacity="0.4"/>
                <line x1="252" y1="150" x2="296" y2="162" stroke="#15803d" strokeWidth="1.5" strokeDasharray="5,4" opacity="0.4"/>
                {/* People circles */}
                <circle cx="86" cy="88" r="13" fill="#15803d"/>
                <circle cx="86" cy="81" r="7" fill="#f0fdf4"/>
                <circle cx="206" cy="56" r="15" fill="#16a34a"/>
                <circle cx="206" cy="47" r="8" fill="#f0fdf4"/>
                <circle cx="332" cy="88" r="13" fill="#15803d"/>
                <circle cx="332" cy="81" r="7" fill="#f0fdf4"/>
                {/* Person connection lines */}
                <line x1="99" y1="85" x2="191" y2="63" stroke="#15803d" strokeWidth="1.5" strokeDasharray="5,4" opacity="0.5"/>
                <line x1="221" y1="63" x2="319" y2="85" stroke="#15803d" strokeWidth="1.5" strokeDasharray="5,4" opacity="0.5"/>
                {/* Trees */}
                <ellipse cx="35" cy="198" rx="14" ry="18" fill="#86efac"/>
                <rect x="32" y="207" width="5" height="8" rx="1" fill="#15803d"/>
                <ellipse cx="380" cy="198" rx="14" ry="18" fill="#86efac"/>
                <rect x="377" y="207" width="5" height="8" rx="1" fill="#15803d"/>
              </svg>
            </div>
          </div>
        </div>

        {/* Features */}
        <FeaturesSection
          title={t('features_title')}
          subtitle={t('features_subtitle')}
          features={[
            { icon: 'skills', title: t('feature_skills_title'), description: t('feature_skills_desc') },
            { icon: 'tools',  title: t('feature_tools_title'),  description: t('feature_tools_desc') },
            { icon: 'events', title: t('feature_events_title'), description: t('feature_events_desc') },
            { icon: 'drives', title: t('feature_drives_title'), description: t('feature_drives_desc') },
            { icon: 'food',   title: t('feature_food_title'),   description: t('feature_food_desc') },
          ]}
        />

        {/* How it works */}
        <HowItWorks
          title={t('how_title')}
          subtitle={t('how_subtitle')}
          steps={[
            { number: '1', title: t('how_step1_title'), description: t('how_step1_desc') },
            { number: '2', title: t('how_step2_title'), description: t('how_step2_desc') },
            { number: '3', title: t('how_step3_title'), description: t('how_step3_desc') },
          ]}
        />

        {/* Recent skills preview */}
        {recentSkills.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800">{t('recently_added')}</h2>
              <Link href="/skills" className="text-sm text-green-700 hover:underline">{t('view_all')}</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recentSkills.map((skill) => (
                <Link
                  key={skill.id}
                  href={`/skills/${skill.id}`}
                  className="block bg-white rounded-lg border border-gray-200 overflow-hidden hover:border-green-400 hover:shadow-sm transition-all"
                >
                  {skill.imageUrl && (
                    <Image
                      src={skill.imageUrl}
                      alt={skill.title}
                      width={640}
                      height={224}
                      unoptimized
                      className="w-full h-28 object-cover"
                    />
                  )}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="font-semibold text-gray-900 line-clamp-1 text-sm">{skill.title}</h3>
                      <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${
                        skill.status === 'available' ? 'bg-green-100 text-green-700'
                        : skill.status === 'busy' ? 'bg-yellow-100 text-yellow-700'
                        : 'bg-gray-100 text-gray-500'
                      }`}>{tCommon(`status.${skill.status}`)}</span>
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      {skill.categoryLabel && <span>{skill.categoryLabel}</span>}
                      {skill.categoryLabel && skill.ownerName && <span> · </span>}
                      {skill.ownerName && <span>{t('by', { name: skill.ownerName })}</span>}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── Logged-in dashboard ───────────────────────────────────────────────────
  let pendingRequestsCount = 0
  try {
    const [pendingResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(skillRequests)
      .where(and(
        or(eq(skillRequests.userFromId, user.id), eq(skillRequests.userToId, user.id)),
        eq(skillRequests.status, 'pending'),
      ))
    pendingRequestsCount = pendingResult?.count ?? 0
  } catch {
    // non-critical — dashboard still renders without badge
  }

  return (
    <div>
      <OnboardingBanner />
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('welcome_back')}</h1>
          <p className="text-sm text-gray-500 mt-1">{t('stats', { count: skillCount })}</p>
        </div>
        <Link
          href="/skills/new"
          className="bg-green-700 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-green-800 transition-colors"
        >
          {t('offer_skill')}
        </Link>
      </div>

      {/* Browse modules */}
      <div className="mb-8">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">{t('browse')}</p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {[
            { href: '/skills',  label: tMod('skills'),  icon: 'skills' as AppIconName },
            { href: '/tools',   label: tMod('tools'),   icon: 'tools' as AppIconName },
            { href: '/events',  label: tMod('events'),  icon: 'events' as AppIconName },
            { href: '/drives',  label: tMod('drives'),  icon: 'drives' as AppIconName },
            { href: '/food',    label: tMod('food'),    icon: 'food' as AppIconName },
            { href: '/radar',   label: tMod('radar'),   icon: 'radar' as AppIconName },
          ].map(({ href, label, icon }) => (
            <Link
              key={href}
              href={href}
              className="bg-white rounded-lg border border-gray-200 p-3 text-center hover:border-green-400 hover:shadow-sm transition-all"
            >
              <div className="mb-1 inline-flex rounded-full bg-emerald-50 p-2 text-emerald-700">
                <AppIcon name={icon} size={18} />
              </div>
              <p className="text-xs font-medium text-gray-700">{label}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* My Activity */}
      <div className="mb-10 pt-2 border-t border-gray-100">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">{t('my_activity')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { href: '/my-requests',       label: t('my_requests'),            icon: 'requests' as AppIconName, badge: pendingRequestsCount },
            { href: '/my-reservations',   label: t('my_tool_reservations'),   icon: 'reservations' as AppIconName },
            { href: '/food/reservations', label: t('my_food_reservations'),   icon: 'food' as AppIconName },
            { href: '/my-events',         label: t('my_events'),              icon: 'events' as AppIconName },
            { href: '/my-drives',         label: t('my_pledges'),             icon: 'pledge' as AppIconName },
            { href: '/profile',           label: tMod('profile'),             icon: 'profile' as AppIconName },
          ].map(({ href, label, icon, badge }) => (
            <Link
              key={href}
              href={href}
              className="bg-white rounded-lg border border-gray-200 p-3 text-center hover:border-green-400 hover:shadow-sm transition-all"
            >
              <div className="relative inline-flex mb-1">
                <div className="inline-flex rounded-full bg-emerald-50 p-2 text-emerald-700">
                  <AppIcon name={icon} size={18} />
                </div>
                {badge !== undefined && badge > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold leading-none text-white">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-gray-700">{label}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Radar widget */}
      {radarLocations.length > 0 && (
        <div className="mb-10">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-800">{t('radar_title')}</h2>
            <Link href="/radar" className="text-sm text-green-700 hover:underline">{t('radar_link')}</Link>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex flex-wrap gap-2">
              {radarLocations
                .filter((l) => l.skillCount > 0)
                .sort((a, b) => b.skillCount - a.skillCount)
                .slice(0, 8)
                .map((loc) => (
                  <Link
                    key={loc.id}
                    href={`/skills?locationId=${loc.id}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-200 hover:border-green-400 hover:bg-green-50 transition-colors text-sm"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        loc.skillCount >= 8 ? 'bg-green-700'
                        : loc.skillCount >= 3 ? 'bg-green-500'
                        : 'bg-green-300'
                      }`}
                    />
                    <span className="text-gray-700 font-medium">{loc.neighborhood}</span>
                    <span className="text-gray-400 text-xs">{loc.skillCount}</span>
                  </Link>
                ))}
            </div>
            {radarLocations.filter((l) => l.skillCount === 0).length > 0 && (
              <p className="text-xs text-gray-400 mt-3">
                {t('neighborhoods_empty', { count: radarLocations.filter((l) => l.skillCount === 0).length })}{' '}
                <Link href="/skills/new" className="text-green-700 hover:underline">{t('be_first')}</Link>
              </p>
            )}
          </div>
        </div>
      )}

      {/* Recent skills */}
      {recentSkills.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">{t('recently_added_skills')}</h2>
            <Link href="/skills" className="text-sm text-green-700 hover:underline">{t('view_all')}</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentSkills.map((skill) => (
              <Link
                key={skill.id}
                href={`/skills/${skill.id}`}
                className="block bg-white rounded-lg border border-gray-200 overflow-hidden hover:border-green-400 hover:shadow-sm transition-all"
              >
                {skill.imageUrl && (
                  <Image
                    src={skill.imageUrl}
                    alt={skill.title}
                    width={640}
                    height={224}
                    unoptimized
                    className="w-full h-28 object-cover"
                  />
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-semibold text-gray-900 line-clamp-1 text-sm">{skill.title}</h3>
                    <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${
                      skill.status === 'available' ? 'bg-green-100 text-green-700'
                      : skill.status === 'busy' ? 'bg-yellow-100 text-yellow-700'
                      : 'bg-gray-100 text-gray-500'
                    }`}>{tCommon(`status.${skill.status}`)}</span>
                  </div>
                  {skill.description && (
                    <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">{skill.description}</p>
                  )}
                  <div className="text-xs text-gray-400 mt-1.5">
                    {skill.categoryLabel && <span>{skill.categoryLabel}</span>}
                    {skill.categoryLabel && skill.locationNeighborhood && <span> · </span>}
                    {skill.locationNeighborhood && <span>{skill.locationNeighborhood}</span>}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
