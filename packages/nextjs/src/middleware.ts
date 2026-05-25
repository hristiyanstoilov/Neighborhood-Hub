import { NextRequest, NextResponse } from 'next/server'

const MOBILE_ORIGIN = 'https://hristiyanstoilov.github.io'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': MOBILE_ORIGIN,
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const origin = request.headers.get('origin') ?? ''

  if (!pathname.startsWith('/api/') || origin !== MOBILE_ORIGIN) {
    return NextResponse.next()
  }

  // Handle CORS preflight from the Expo Web build on GitHub Pages
  if (request.method === 'OPTIONS') {
    return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
  }

  // Attach CORS headers to all other cross-origin API responses
  const response = NextResponse.next()
  Object.entries(CORS_HEADERS).forEach(([k, v]) => response.headers.set(k, v))
  return response
}

export const config = {
  matcher: '/api/(.*)',
}
