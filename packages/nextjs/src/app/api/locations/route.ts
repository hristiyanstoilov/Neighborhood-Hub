import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { locations, skills } from '@/db/schema'
import { eq, and, isNull, sql } from 'drizzle-orm'
import { feedPublicRatelimit } from '@/lib/ratelimit'
import { getClientIp } from '@/lib/middleware'

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    const { success } = await feedPublicRatelimit.limit(ip)
    if (!success) return NextResponse.json({ error: 'TOO_MANY_REQUESTS' }, { status: 429 })

    const rows = await db
      .select({
        id: locations.id,
        city: locations.city,
        neighborhood: locations.neighborhood,
        lat: locations.lat,
        lng: locations.lng,
        skillCount: sql<number>`count(${skills.id})::int`,
      })
      .from(locations)
      .leftJoin(
        skills,
        and(
          eq(skills.locationId, locations.id),
          isNull(skills.deletedAt),
          eq(skills.status, 'available')
        )
      )
      .groupBy(
        locations.id,
        locations.city,
        locations.neighborhood,
        locations.lat,
        locations.lng
      )
      .orderBy(locations.city, locations.neighborhood)

    return NextResponse.json(
      { data: rows },
      { headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=60' } }
    )
  } catch (err) {
    console.error('[GET /api/locations]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
}
