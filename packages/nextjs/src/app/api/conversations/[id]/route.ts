import { NextRequest, NextResponse } from 'next/server'
import { and, count, desc, eq, isNull, ne } from 'drizzle-orm'
import { db } from '@/db'
import { conversations, messages, profiles } from '@/db/schema'
import { requireAuthWithRateLimit } from '@/lib/middleware'
import { DEFAULT_PROFILE_NAME } from '@/lib/constants'
import { uuidSchema } from '@/lib/schemas/skill'

export const GET = requireAuthWithRateLimit(async (
  req: NextRequest,
  { params, user }
) => {
  try {
    const conversationId = params.id as string
    if (!uuidSchema.safeParse(conversationId).success) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    // Fetch conversation first — need participant IDs before parallel sub-queries
    const [convo] = await db
      .select({
        id: conversations.id,
        participantA: conversations.participantA,
        participantB: conversations.participantB,
        createdAt: conversations.createdAt,
        updatedAt: conversations.updatedAt,
      })
      .from(conversations)
      .where(eq(conversations.id, conversationId))

    if (!convo) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    const currentUserIsParticipant = convo.participantA === user.sub || convo.participantB === user.sub
    if (!currentUserIsParticipant) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
    }

    const otherUserId = convo.participantA === user.sub ? convo.participantB : convo.participantA

    // Parallel sub-queries — profile, unread count, last message
    const [[otherProfile], [unreadResult], [lastMessage]] = await Promise.all([
      db
        .select({ userId: profiles.userId, name: profiles.name, avatarUrl: profiles.avatarUrl })
        .from(profiles)
        .where(eq(profiles.userId, otherUserId)),
      db
        .select({ unreadCount: count() })
        .from(messages)
        .where(and(eq(messages.conversationId, conversationId), ne(messages.senderId, user.sub), isNull(messages.readAt))),
      db
        .select({ body: messages.body, createdAt: messages.createdAt, senderId: messages.senderId })
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(desc(messages.createdAt))
        .limit(1),
    ])

    return NextResponse.json({
      data: {
        id: convo.id,
        otherUserId,
        otherUserName: otherProfile?.name ?? DEFAULT_PROFILE_NAME,
        otherUserAvatarUrl: otherProfile?.avatarUrl ?? null,
        lastMessage: lastMessage ? {
          body: lastMessage.body,
          createdAt: lastMessage.createdAt,
          senderId: lastMessage.senderId,
        } : null,
        unreadCount: Number(unreadResult?.unreadCount ?? 0),
        createdAt: convo.createdAt,
        updatedAt: convo.updatedAt,
      },
    })
  } catch (err) {
    console.error('[GET /api/conversations/[id]]', err)
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 })
  }
})
