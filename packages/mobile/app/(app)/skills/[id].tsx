import { useMutation, useQuery } from '@tanstack/react-query'
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native'
import { showAlert } from '../../../lib/show-alert'
import { useEffect, useRef, useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useAuth } from '../../../contexts/auth'
import { apiFetch } from '../../../lib/api'
import {
  fetchSkillDetail,
  skillDetailKeys,
  SkillNotFoundError,
} from '../../../lib/queries/skill-detail'
import {
  SkillDetailErrorState,
  SkillDetailLoadingState,
  SkillDetailNotFoundState,
} from './_components/_skill-detail-states'
import { SKILL_STATUS_COLORS } from '../../../lib/format'

export default function SkillDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { user } = useAuth()
  const router = useRouter()
  const hydratedSkillId = useRef<string | null>(null)
  const [endorsementCount, setEndorsementCount] = useState(0)
  const [isEndorsedByMe, setIsEndorsedByMe] = useState(false)

  const skillQuery = useQuery({
    queryKey: skillDetailKeys.detail(id ?? ''),
    queryFn: () => fetchSkillDetail(id as string),
    enabled: Boolean(id),
  })

  const resendVerificationMutation = useMutation({
    mutationFn: async () => {
      const res = await apiFetch('/api/auth/resend-verification', { method: 'POST' })
      const json = await res.json().catch(() => null)
      return { res, json }
    },
  })

  const endorsementMutation = useMutation({
    mutationFn: async (action: 'endorse' | 'unendorse') => {
      const res = await apiFetch(`/api/skills/${skillQuery.data?.id}/endorse`, {
        method: action === 'endorse' ? 'POST' : 'DELETE',
      })
      const json = await res.json().catch(() => null)

      if (!res.ok && !(action === 'endorse' && res.status === 409)) {
        const errorMessages: Record<string, string> = {
          NOT_FOUND: 'This skill could not be found.',
          CANNOT_ENDORSE_OWN_SKILL: 'You cannot endorse your own skill.',
          ALREADY_ENDORSED: 'You have already endorsed this skill.',
          TOO_MANY_REQUESTS: 'Too many requests. Please wait and try again.',
        }
        const errorCode = json && typeof json === 'object' && 'error' in json && typeof (json as { error?: unknown }).error === 'string'
          ? (json as { error: string }).error
          : 'UNKNOWN_ERROR'
        throw new Error(errorMessages[errorCode] ?? 'Something went wrong.')
      }

      return { action, status: res.status }
    },
    onSuccess: ({ action, status }) => {
      if (action === 'endorse') {
        setIsEndorsedByMe(true)
        if (status === 201) {
          setEndorsementCount((count) => count + 1)
        }
      } else {
        setIsEndorsedByMe(false)
        setEndorsementCount((count) => Math.max(0, count - 1))
      }
    },
    onError: (error: Error) => {
      showAlert('Could not update endorsement', error.message)
    },
  })

  useEffect(() => {
    if (!skillQuery.data) return
    if (hydratedSkillId.current === skillQuery.data.id) return

    setEndorsementCount(skillQuery.data.endorsementCount ?? 0)
    setIsEndorsedByMe(Boolean(skillQuery.data.isEndorsedByMe))
    hydratedSkillId.current = skillQuery.data.id
  }, [skillQuery.data])

  function handleRequest() {
    if (!user) {
      showAlert('Login required', 'Please login to request this skill.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/(auth)/login') },
      ])
      return
    }

    if (!user.emailVerifiedAt) {
      showAlert(
        'Email not verified',
        'Please verify your email before requesting skills.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Resend email',
            onPress: async () => {
              try {
                const { res, json } = await resendVerificationMutation.mutateAsync()
                if (res.ok) {
                  showAlert('Email sent', 'Check your inbox for the verification link.')
                } else if (json.error === 'EMAIL_ALREADY_VERIFIED') {
                  showAlert('Already verified', 'Your email is already verified. Please reload the app.')
                } else {
                  showAlert('Error', 'Could not send email. Please try again.')
                }
              } catch {
                showAlert('Error', 'Network error. Please try again.')
              }
            },
          },
        ]
      )
      return
    }

    router.push(`/(app)/skills/request/${skillQuery.data?.id}`)
  }

  function handleEndorsementPress() {
    if (!user) {
      showAlert('Login required', 'Please login to endorse this skill.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/(auth)/login') },
      ])
      return
    }

    endorsementMutation.mutate(isEndorsedByMe ? 'unendorse' : 'endorse')
  }

  if (skillQuery.isLoading) {
    return <SkillDetailLoadingState />
  }

  if (skillQuery.error instanceof SkillNotFoundError) {
    return <SkillDetailNotFoundState onBack={() => router.back()} />
  }

  if (skillQuery.isError || !skillQuery.data) {
    return <SkillDetailErrorState onBack={() => router.back()} />
  }

  const skill = skillQuery.data
  const statusStyle = SKILL_STATUS_COLORS[skill.status] ?? SKILL_STATUS_COLORS.available
  const isOwner = user?.id === skill.ownerId
  const canRequest = !isOwner && skill.status === 'available'
  const endorsementLabel = endorsementCount === 1 ? '1 endorsement' : `${endorsementCount} endorsements`

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Banner image */}
      {skill.imageUrl && (
        <Image
          source={{ uri: skill.imageUrl }}
          style={styles.bannerImage}
          resizeMode="cover"
        />
      )}

      {/* Badges */}
      <View style={styles.bodyPadding}>
      <View style={styles.badges}>
        {skill.category && (
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{skill.category}</Text>
          </View>
        )}
        <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
          <Text style={[styles.statusText, { color: statusStyle.text }]}>{skill.status}</Text>
        </View>
      </View>

      {/* Title */}
      <Text style={styles.title}>{skill.title}</Text>

      <View style={styles.endorsementSection}>
        <Text style={styles.endorsementCount}>{endorsementLabel}</Text>
        {!isOwner && (
          <TouchableOpacity
            style={[
              styles.endorsementButton,
              isEndorsedByMe && styles.endorsementButtonActive,
              endorsementMutation.isPending && styles.endorsementButtonDisabled,
            ]}
            onPress={handleEndorsementPress}
            disabled={endorsementMutation.isPending}
            activeOpacity={0.8}
          >
            <Text style={[styles.endorsementButtonText, isEndorsedByMe && styles.endorsementButtonTextActive]}>
              {endorsementMutation.isPending
                ? 'Updating…'
                : isEndorsedByMe
                  ? 'Remove endorsement'
                  : 'Endorse'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Owner */}
      {skill.ownerName && (
        <TouchableOpacity onPress={() => router.push(`/(app)/users/${skill.ownerId}`)}>
          <Text style={styles.owner}>
            Offered by <Text style={styles.ownerLink}>{skill.ownerName}</Text>
          </Text>
        </TouchableOpacity>
      )}

      {/* Location */}
      {skill.location && (
        <Text style={styles.meta}>📍 {skill.location}</Text>
      )}

      {/* Available hours */}
      {skill.availableHours != null && (
        <Text style={styles.meta}>🕐 {skill.availableHours}h available</Text>
      )}

      {/* Description */}
      {skill.description && (
        <View style={styles.descriptionBox}>
          <Text style={styles.descriptionLabel}>About this skill</Text>
          <Text style={styles.descriptionText}>{skill.description}</Text>
        </View>
      )}

      </View>

      {/* Request button */}
      <View style={styles.bodyPadding}>
      {isOwner ? (
        <View style={styles.ownerActions}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => router.push(`/(app)/skills/edit/${skill.id}`)}
          >
            <Text style={styles.editButtonText}>Edit skill</Text>
          </TouchableOpacity>
          <View style={styles.ownerNotice}>
            <Text style={styles.ownerNoticeText}>You are the owner of this listing.</Text>
          </View>
        </View>
      ) : canRequest ? (
        <TouchableOpacity
          style={styles.requestButton}
          onPress={handleRequest}
        >
          <Text style={styles.requestButtonText}>
            {user ? 'Request this skill' : 'Login to request'}
          </Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.unavailableNotice}>
          <Text style={styles.unavailableText}>This skill is currently not available.</Text>
        </View>
      )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  content: {
    paddingBottom: 40,
  },
  bannerImage: {
    width: '100%',
    height: 200,
    marginBottom: 16,
  },
  bodyPadding: {
    paddingHorizontal: 20,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f3f4f6',
  },
  badges: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  categoryBadge: {
    backgroundColor: '#f0fdf4',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  categoryText: {
    fontSize: 12,
    color: '#15803d',
    fontWeight: '500',
  },
  statusBadge: {
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 6,
  },
  endorsementSection: {
    marginBottom: 10,
  },
  endorsementCount: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  endorsementButton: {
    marginTop: 10,
    backgroundColor: '#15803d',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  endorsementButtonActive: {
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  endorsementButtonDisabled: {
    opacity: 0.6,
  },
  endorsementButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },
  endorsementButtonTextActive: {
    color: '#b91c1c',
  },
  owner: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  ownerLink: {
    color: '#15803d',
    fontWeight: '500',
  },
  meta: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 4,
  },
  descriptionBox: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 16,
    marginTop: 16,
    marginBottom: 4,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  descriptionText: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 22,
  },
  requestButton: {
    backgroundColor: '#15803d',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  requestButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  ownerActions: {
    marginTop: 24,
    gap: 10,
  },
  editButton: {
    backgroundColor: '#15803d',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  editButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  ownerNotice: {
    backgroundColor: '#f0f9ff',
    borderRadius: 10,
    padding: 14,
    marginTop: 24,
    alignItems: 'center',
  },
  ownerNoticeText: {
    color: '#0369a1',
    fontSize: 13,
  },
  unavailableNotice: {
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    padding: 14,
    marginTop: 24,
    alignItems: 'center',
  },
  unavailableText: {
    color: '#9ca3af',
    fontSize: 13,
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 6,
  },
  notFoundSub: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 20,
  },
  errorText: {
    fontSize: 14,
    color: '#dc2626',
    marginBottom: 20,
  },
  backButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#15803d',
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontWeight: '500',
  },
})
