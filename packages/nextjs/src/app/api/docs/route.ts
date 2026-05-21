import { type NextRequest, NextResponse } from 'next/server'
import { getClientIp } from '@/lib/middleware'
import { searchPublicRatelimit } from '@/lib/ratelimit'

const ENDPOINTS = [
  {
    group: 'Authentication',
    routes: [
      { method: 'POST', path: '/api/auth/register',             auth: 'public',   description: 'Create a new account' },
      { method: 'POST', path: '/api/auth/login',                auth: 'public',   description: 'Obtain access + refresh tokens' },
      { method: 'POST', path: '/api/auth/logout',               auth: 'required', description: 'Revoke refresh token' },
      { method: 'POST', path: '/api/auth/refresh',              auth: 'cookie',   description: 'Exchange refresh token for new access token' },
      { method: 'GET',  path: '/api/auth/me',                   auth: 'required', description: 'Fetch current user profile' },
      { method: 'POST', path: '/api/auth/verify-email',         auth: 'public',   description: 'Verify email address with one-time token' },
      { method: 'POST', path: '/api/auth/resend-verification',  auth: 'public',   description: 'Resend email verification link' },
      { method: 'POST', path: '/api/auth/forgot-password',      auth: 'public',   description: 'Send password reset email' },
      { method: 'POST', path: '/api/auth/reset-password',       auth: 'public',   description: 'Reset password with token from email' },
    ],
  },
  {
    group: 'Account',
    routes: [
      { method: 'PATCH',  path: '/api/account',         auth: 'verified', description: 'Change email or password' },
      { method: 'DELETE', path: '/api/account',         auth: 'verified', description: 'Soft-delete account and cancel active reservations' },
    ],
  },
  {
    group: 'Profile',
    routes: [
      { method: 'GET',    path: '/api/profile',         auth: 'required', description: 'Get own profile' },
      { method: 'PATCH',  path: '/api/profile',         auth: 'verified', description: 'Update name, bio, location, visibility' },
      { method: 'DELETE', path: '/api/profile/avatar',  auth: 'verified', description: 'Remove avatar image' },
      { method: 'GET',    path: '/api/profile/export',  auth: 'verified', description: 'GDPR data export (JSON)' },
      { method: 'GET',    path: '/api/profile/skills',  auth: 'required', description: 'List skills attached to own profile' },
      { method: 'POST',   path: '/api/upload',          auth: 'verified', description: 'Upload image; returns CDN URL (multipart/form-data)' },
      { method: 'GET',    path: '/api/me/stats',        auth: 'required', description: 'Gamification stats for current user' },
      { method: 'GET',    path: '/api/me/time-credits', auth: 'required', description: 'Time credit balance' },
    ],
  },
  {
    group: 'Skills',
    routes: [
      { method: 'GET',   path: '/api/skills',                          auth: 'public',   description: 'List skills with filters (search, category, location)' },
      { method: 'POST',  path: '/api/skills',                          auth: 'verified', description: 'Create a skill listing' },
      { method: 'GET',   path: '/api/skills/:id',                      auth: 'public',   description: 'Get skill detail' },
      { method: 'PATCH', path: '/api/skills/:id',                      auth: 'verified', description: 'Update skill listing' },
      { method: 'DELETE',path: '/api/skills/:id',                      auth: 'verified', description: 'Soft-delete skill listing' },
      { method: 'PATCH', path: '/api/skills/:id/status',               auth: 'verified', description: 'Toggle skill active/paused status' },
      { method: 'POST',  path: '/api/skills/:id/endorse',              auth: 'verified', description: 'Endorse a skill (toggle)' },
      { method: 'GET',   path: '/api/skill-requests',                  auth: 'required', description: 'List incoming/outgoing skill requests' },
      { method: 'POST',  path: '/api/skill-requests',                  auth: 'verified', description: 'Create a skill request' },
      { method: 'PATCH', path: '/api/skill-requests/:id',              auth: 'verified', description: 'Accept, reject, or complete a skill request' },
    ],
  },
  {
    group: 'Tools',
    routes: [
      { method: 'GET',   path: '/api/tools',                 auth: 'public',   description: 'List tool listings with filters' },
      { method: 'POST',  path: '/api/tools',                 auth: 'verified', description: 'List a tool for lending' },
      { method: 'GET',   path: '/api/tools/:id',             auth: 'public',   description: 'Get tool detail' },
      { method: 'PATCH', path: '/api/tools/:id',             auth: 'verified', description: 'Update tool listing' },
      { method: 'DELETE',path: '/api/tools/:id',             auth: 'verified', description: 'Soft-delete tool listing' },
      { method: 'GET',   path: '/api/tool-reservations',     auth: 'required', description: 'List incoming/outgoing tool reservations' },
      { method: 'POST',  path: '/api/tool-reservations',     auth: 'verified', description: 'Request to borrow a tool' },
      { method: 'PATCH', path: '/api/tool-reservations/:id', auth: 'verified', description: 'Approve, reject, or confirm tool return' },
    ],
  },
  {
    group: 'Events',
    routes: [
      { method: 'GET',    path: '/api/events',          auth: 'public',   description: 'List community events with filters' },
      { method: 'POST',   path: '/api/events',          auth: 'verified', description: 'Create an event' },
      { method: 'GET',    path: '/api/events/:id',      auth: 'public',   description: 'Get event detail' },
      { method: 'PATCH',  path: '/api/events/:id',      auth: 'verified', description: 'Update event' },
      { method: 'DELETE', path: '/api/events/:id',      auth: 'verified', description: 'Cancel and soft-delete event' },
      { method: 'POST',   path: '/api/events/:id/rsvp', auth: 'verified', description: 'Attend event (capacity-guarded)' },
      { method: 'DELETE', path: '/api/events/:id/rsvp', auth: 'required', description: 'Cancel RSVP' },
      { method: 'GET',    path: '/api/events/rsvps',    auth: 'required', description: 'List own RSVPs' },
    ],
  },
  {
    group: 'Food Shares',
    routes: [
      { method: 'GET',    path: '/api/food-shares',                             auth: 'public',   description: 'List active food shares' },
      { method: 'POST',   path: '/api/food-shares',                             auth: 'verified', description: 'Create a food share' },
      { method: 'GET',    path: '/api/food-shares/:id',                         auth: 'public',   description: 'Get food share detail' },
      { method: 'PATCH',  path: '/api/food-shares/:id',                         auth: 'verified', description: 'Update food share' },
      { method: 'DELETE', path: '/api/food-shares/:id',                         auth: 'verified', description: 'Soft-delete food share' },
      { method: 'GET',    path: '/api/food-shares/:id/reservations',            auth: 'required', description: 'List reservations for a food share' },
      { method: 'POST',   path: '/api/food-shares/:id/reservations',            auth: 'verified', description: 'Reserve food (quantity-guarded)' },
      { method: 'PATCH',  path: '/api/food-shares/:id/reservations/:resId',     auth: 'verified', description: 'Approve, reject, or mark picked-up' },
      { method: 'DELETE', path: '/api/food-shares/:id/reservations/:resId',     auth: 'verified', description: 'Cancel reservation' },
      { method: 'GET',    path: '/api/food-reservations',                       auth: 'required', description: 'List own food reservations' },
    ],
  },
  {
    group: 'Community Drives',
    routes: [
      { method: 'GET',    path: '/api/drives',                        auth: 'public',   description: 'List drives with filters (status, type, search)' },
      { method: 'POST',   path: '/api/drives',                        auth: 'verified', description: 'Start a community drive' },
      { method: 'GET',    path: '/api/drives/:id',                    auth: 'public',   description: 'Get drive detail' },
      { method: 'PATCH',  path: '/api/drives/:id',                    auth: 'verified', description: 'Update drive' },
      { method: 'DELETE', path: '/api/drives/:id',                    auth: 'verified', description: 'Soft-delete drive' },
      { method: 'GET',    path: '/api/drives/:id/pledges',            auth: 'public',   description: 'List pledges for a drive' },
      { method: 'POST',   path: '/api/drives/:id/pledges',            auth: 'verified', description: 'Pledge support (idempotent)' },
      { method: 'PATCH',  path: '/api/drives/:id/pledges/:pledgeId',  auth: 'verified', description: 'Cancel or fulfil a pledge' },
      { method: 'GET',    path: '/api/drives/pledges',                auth: 'required', description: 'List own pledges' },
    ],
  },
  {
    group: 'Users & Social',
    routes: [
      { method: 'GET',    path: '/api/users/:id',         auth: 'public',   description: 'Get public user profile' },
      { method: 'POST',   path: '/api/users/:id/block',   auth: 'required', description: 'Block a user' },
      { method: 'DELETE', path: '/api/users/:id/block',   auth: 'required', description: 'Unblock a user' },
      { method: 'GET',    path: '/api/users/search',      auth: 'required', description: 'Search users by name or email' },
      { method: 'GET',    path: '/api/ratings',           auth: 'required', description: 'List ratings given or received' },
      { method: 'POST',   path: '/api/ratings',           auth: 'verified', description: 'Rate a completed transaction' },
      { method: 'GET',    path: '/api/ratings/check',     auth: 'required', description: 'Check if a rating can be submitted' },
    ],
  },
  {
    group: 'Messaging',
    routes: [
      { method: 'GET',  path: '/api/conversations',              auth: 'verified', description: 'List own conversations' },
      { method: 'POST', path: '/api/conversations',              auth: 'verified', description: 'Start or reuse a DM conversation' },
      { method: 'GET',  path: '/api/conversations/:id',          auth: 'verified', description: 'Get conversation with last messages' },
      { method: 'GET',  path: '/api/conversations/:id/messages', auth: 'verified', description: 'Paginated message history' },
      { method: 'POST', path: '/api/conversations/:id/messages', auth: 'verified', description: 'Send a message' },
    ],
  },
  {
    group: 'AI Assistant',
    routes: [
      { method: 'GET',    path: '/api/ai/chat',                  auth: 'verified', description: 'List AI conversations' },
      { method: 'POST',   path: '/api/ai/chat',                  auth: 'verified', description: 'Send message to AI assistant (rate-limited)' },
      { method: 'DELETE', path: '/api/ai/conversations/:id',     auth: 'verified', description: 'Delete an AI conversation' },
      { method: 'GET',    path: '/api/ai/summary',               auth: 'verified', description: 'AI-generated skill summary' },
      { method: 'GET',    path: '/api/ai/recommendations',       auth: 'verified', description: 'Personalised skill recommendations' },
    ],
  },
  {
    group: 'Discovery',
    routes: [
      { method: 'GET', path: '/api/feed',           auth: 'public',   description: 'Activity feed (recent listings and events)' },
      { method: 'GET', path: '/api/search',         auth: 'public',   description: 'Unified full-text search across all content types' },
      { method: 'GET', path: '/api/map',            auth: 'public',   description: 'Geo-filtered listing markers' },
      { method: 'GET', path: '/api/leaderboard',    auth: 'public',   description: 'Top users by points' },
      { method: 'GET', path: '/api/categories',     auth: 'public',   description: 'List skill categories' },
      { method: 'GET', path: '/api/locations',      auth: 'public',   description: 'List neighbourhoods' },
    ],
  },
  {
    group: 'Notifications',
    routes: [
      { method: 'GET',  path: '/api/notifications',           auth: 'required', description: 'List own notifications' },
      { method: 'POST', path: '/api/notifications/read',      auth: 'required', description: 'Mark specific notifications as read' },
      { method: 'POST', path: '/api/notifications/read-all',  auth: 'required', description: 'Mark all notifications as read' },
      { method: 'POST', path: '/api/push-tokens',             auth: 'required', description: 'Register an Expo push token' },
    ],
  },
  {
    group: 'Misc',
    routes: [
      { method: 'POST', path: '/api/reports',   auth: 'required', description: 'Submit a content or user report' },
      { method: 'POST', path: '/api/contact',   auth: 'public',   description: 'Send a contact form message' },
      { method: 'POST', path: '/api/consent',   auth: 'public',   description: 'Record analytics consent choice' },
      { method: 'GET',  path: '/api/health',    auth: 'public',   description: 'Liveness check' },
      { method: 'GET',  path: '/api/docs',      auth: 'public',   description: 'This page' },
    ],
  },
  {
    group: 'Admin (role = admin)',
    routes: [
      { method: 'GET',   path: '/api/admin/users',             auth: 'admin', description: 'List users with search and role filter' },
      { method: 'PATCH', path: '/api/admin/users/:id',         auth: 'admin', description: 'Ban, unban, verify, or promote/demote user' },
      { method: 'GET',   path: '/api/admin/reports',           auth: 'admin', description: 'List content reports' },
      { method: 'PATCH', path: '/api/admin/reports/:id',       auth: 'admin', description: 'Review or dismiss a report' },
      { method: 'GET',   path: '/api/admin/listings',          auth: 'admin', description: 'List all content for moderation' },
      { method: 'GET',   path: '/api/admin/audit',             auth: 'admin', description: 'Audit log' },
      { method: 'POST',  path: '/api/admin/expire-stale',      auth: 'admin', description: 'Cancel stale pending reservations' },
      { method: 'POST',  path: '/api/admin/data-retention',    auth: 'admin', description: 'Run GDPR data-retention sweep' },
      { method: 'POST',  path: '/api/admin/cleanup',           auth: 'admin', description: 'Soft-delete expired listings' },
      { method: 'POST',  path: '/api/admin/purge-deleted-users', auth: 'admin', description: 'Hard-delete users soft-deleted >30 days' },
      { method: 'POST',  path: '/api/admin/recalc-ratings',    auth: 'admin', description: 'Recompute cached rating averages' },
    ],
  },
]

const METHOD_COLOR: Record<string, string> = {
  GET:    '#22c55e',
  POST:   '#3b82f6',
  PATCH:  '#f59e0b',
  DELETE: '#ef4444',
}

const AUTH_LABEL: Record<string, { label: string; color: string }> = {
  public:   { label: 'Public',    color: '#6b7280' },
  cookie:   { label: 'Cookie',    color: '#8b5cf6' },
  required: { label: 'Auth',      color: '#3b82f6' },
  verified: { label: 'Verified',  color: '#22c55e' },
  admin:    { label: 'Admin',     color: '#f59e0b' },
}

function renderHtml(): string {
  const groups = ENDPOINTS.map(({ group, routes }) => {
    const rows = routes.map(({ method, path, auth, description }) => {
      const mc = METHOD_COLOR[method] ?? '#6b7280'
      const al = AUTH_LABEL[auth] ?? AUTH_LABEL.public
      return `
        <tr>
          <td><span style="background:${mc};color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:600;font-family:monospace">${method}</span></td>
          <td style="font-family:monospace;font-size:13px;padding:6px 12px">${path}</td>
          <td><span style="background:${al.color}22;color:${al.color};padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600">${al.label}</span></td>
          <td style="font-size:13px;color:#374151">${description}</td>
        </tr>`
    }).join('')

    return `
      <section style="margin-bottom:2rem">
        <h2 style="font-size:16px;font-weight:700;color:#111827;border-bottom:1px solid #e5e7eb;padding-bottom:6px;margin-bottom:8px">${group}</h2>
        <table style="width:100%;border-collapse:collapse">
          <tbody>${rows}</tbody>
        </table>
      </section>`
  }).join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Neighborhood Hub — API Reference</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 900px; margin: 0 auto; padding: 2rem 1rem; color: #111827; background: #f9fafb; }
    h1   { font-size: 24px; font-weight: 800; margin-bottom: 4px; }
    p.sub { color: #6b7280; font-size: 14px; margin-bottom: 2rem; }
    tr:hover td { background: #f3f4f6; }
    td { padding: 5px 8px; vertical-align: middle; }
    td:first-child { white-space: nowrap; }
    td:nth-child(2) { min-width: 260px; }
    .legend { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 1.5rem; font-size: 12px; color: #6b7280; }
  </style>
</head>
<body>
  <h1>Neighborhood Hub — API Reference</h1>
  <p class="sub">REST JSON API · Base URL: <code>/api</code> · Auth: <code>Authorization: Bearer &lt;access_token&gt;</code></p>
  <div class="legend">
    <span><b style="color:#22c55e">GET</b> read</span>
    <span><b style="color:#3b82f6">POST</b> create</span>
    <span><b style="color:#f59e0b">PATCH</b> update</span>
    <span><b style="color:#ef4444">DELETE</b> remove</span>
    <span>·</span>
    <span><b style="color:#6b7280">Public</b> no auth</span>
    <span><b style="color:#3b82f6">Auth</b> valid JWT</span>
    <span><b style="color:#22c55e">Verified</b> email confirmed</span>
    <span><b style="color:#f59e0b">Admin</b> admin role only</span>
  </div>
  ${groups}
</body>
</html>`
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const { success } = await searchPublicRatelimit.limit(`docs:${ip}`)
  if (!success) return new NextResponse('Too Many Requests', { status: 429 })

  return new NextResponse(renderHtml(), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
