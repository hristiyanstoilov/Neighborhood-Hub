import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native'
import {
  getSkillRequestActionErrorMessage,
  skillRequestsKeys,
  type RequestAction,
  type SkillRequestRow,
  updateSkillRequestAction,
} from '../lib/queries/skill-requests'
import { fetchRatingCheck, ratingsKeys } from '../lib/queries/ratings'
import { useToast } from '../lib/toast'
import { showAlert } from '../lib/show-alert'
import { formatDateTime, formatMeetingType } from '../lib/format'
import { RatingModal } from '../app/(app)/_components/_RatingModal'
import { mobileTheme } from '../lib/theme'

interface Props {
  request: SkillRequestRow
  viewerId: string
}

const TERMINAL = ['rejected', 'completed', 'cancelled']

const ACTION_TOASTS: Record<RequestAction, string> = {
  accept:   'Request accepted',
  reject:   'Request rejected',
  complete: 'Session marked as completed',
  cancel:   'Request cancelled',
}

export default function RequestCard({ request, viewerId }: Props) {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const [ratingVisible, setRatingVisible] = useState(false)
  const mutation = useMutation({
    mutationFn: updateSkillRequestAction,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: skillRequestsKeys.all })
    },
  })

  const isOwner = request.userToId === viewerId
  const isRequester = request.userFromId === viewerId
  const otherName = isOwner ? request.requesterName : request.ownerName
  const ratedUserId = isOwner ? request.userFromId : request.userToId
  const ratedUserName = otherName ?? 'neighbor'
  const statusStyle = mobileTheme.status.request[request.status as keyof typeof mobileTheme.status.request] ?? mobileTheme.status.request.cancelled
  const isTerminal = TERMINAL.includes(request.status)

  const ratingCheckQuery = useQuery({
    queryKey: ratingsKeys.check(viewerId, 'skill_request', request.id),
    queryFn: () => fetchRatingCheck('skill_request', request.id),
    enabled: request.status === 'completed',
    staleTime: 15_000,
  })

  async function performAction(action: RequestAction, cancellationReason?: string) {
    try {
      await mutation.mutateAsync({
        requestId: request.id,
        action,
        cancellationReason,
      })
      showToast({ message: ACTION_TOASTS[action], variant: 'success' })
    } catch (error) {
      const errorCode = error instanceof Error ? error.message : 'UNKNOWN_ERROR'
      showAlert('Error', getSkillRequestActionErrorMessage(errorCode))
    }
  }

  function confirmCancel() {
    showAlert(
      'Cancel request',
      'Please provide a reason:',
      [
        { text: 'No, keep it', style: 'cancel' },
        {
          text: 'Cancel request',
          style: 'destructive',
          onPress: () => {
            // On mobile we use a fixed reason since Alert.prompt is iOS-only
            // and this keeps cross-platform consistency
            performAction('cancel', 'Cancelled by user')
          },
        },
      ]
    )
  }

  function confirmAction(action: 'accept' | 'reject' | 'complete') {
    const labels: Record<string, { title: string; message: string }> = {
      accept:   { title: 'Accept request',   message: 'Accept this skill request?' },
      reject:   { title: 'Reject request',   message: 'Reject this skill request?' },
      complete: { title: 'Mark complete',    message: 'Mark this session as completed?' },
    }
    const { title, message } = labels[action]
    showAlert(title, message, [
      { text: 'No', style: 'cancel' },
      { text: 'Yes', onPress: () => performAction(action) },
    ])
  }

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.skillTitle} numberOfLines={1}>{request.skillTitle}</Text>
          <Text style={styles.otherParty}>
            {isOwner ? 'From' : 'To'}: {otherName ?? 'Unknown'}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
          <Text style={[styles.badgeText, { color: statusStyle.text }]}>
            {request.status}
          </Text>
        </View>
      </View>

      {/* Details */}
      <View style={styles.details}>
        <Text style={styles.detailLabel}>Start</Text>
        <Text style={styles.detailValue}>{formatDateTime(request.scheduledStart)}</Text>
        <Text style={styles.detailLabel}>End</Text>
        <Text style={styles.detailValue}>{formatDateTime(request.scheduledEnd)}</Text>
        <Text style={styles.detailLabel}>Meeting</Text>
        <Text style={styles.detailValue}>{formatMeetingType(request.meetingType)}</Text>
      </View>

      {request.notes ? (
        <Text style={styles.notes}>{request.notes}</Text>
      ) : null}

      {request.cancellationReason ? (
        <Text style={styles.cancelReason}>Reason: {request.cancellationReason}</Text>
      ) : null}

      {/* Action buttons */}
      {!isTerminal && !mutation.isPending && (
        <View style={styles.actions}>
          {isOwner && request.status === 'pending' && (
            <>
              <TouchableOpacity
                style={[styles.btn, styles.btnGreen]}
                onPress={() => confirmAction('accept')}
              >
                <Text style={styles.btnTextWhite}>Accept</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnRed]}
                onPress={() => confirmAction('reject')}
              >
                <Text style={styles.btnTextWhite}>Reject</Text>
              </TouchableOpacity>
            </>
          )}

          {isRequester && request.status === 'accepted' && (
            <TouchableOpacity
              style={[styles.btn, styles.btnBlue]}
              onPress={() => confirmAction('complete')}
            >
              <Text style={styles.btnTextWhite}>Mark complete</Text>
            </TouchableOpacity>
          )}

          {((isRequester && request.status === 'pending') || request.status === 'accepted') && (
            <TouchableOpacity
              style={[styles.btn, styles.btnGray]}
              onPress={confirmCancel}
            >
              <Text style={styles.btnTextGray}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {mutation.isPending && (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={mobileTheme.colors.primary} />
        </View>
      )}

      {request.status === 'completed' && !ratingCheckQuery.isLoading && (
        ratingCheckQuery.data?.hasRated ? (
          <Text style={styles.ratedText}>
            You rated {ratedUserName} {ratingCheckQuery.data.existingRating?.score ?? '—'} ★
          </Text>
        ) : (
          <TouchableOpacity style={[styles.btn, styles.btnAmber]} onPress={() => setRatingVisible(true)}>
            <Text style={styles.btnTextAmber}>Rate {ratedUserName}</Text>
          </TouchableOpacity>
        )
      )}

      <RatingModal
        viewerId={viewerId}
        visible={ratingVisible}
        onClose={() => setRatingVisible(false)}
        contextType="skill_request"
        contextId={request.id}
        ratedUserId={ratedUserId}
        ratedUserName={ratedUserName}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: mobileTheme.colors.surface,
    borderRadius: mobileTheme.radius.md,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: mobileTheme.colors.borderSoft,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 8,
  },
  headerLeft: {
    flex: 1,
  },
  skillTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: mobileTheme.colors.textPrimary,
    marginBottom: 2,
  },
  otherParty: {
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
  },
  badge: {
    borderRadius: mobileTheme.radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  details: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: 11,
    color: mobileTheme.colors.textSubtle,
    width: 50,
  },
  detailValue: {
    fontSize: 12,
    color: mobileTheme.colors.textSecondary,
    flex: 1,
    minWidth: 120,
    marginBottom: 2,
  },
  notes: {
    fontSize: 12,
    color: mobileTheme.colors.textMuted,
    fontStyle: 'italic',
    borderLeftWidth: 2,
    borderLeftColor: mobileTheme.colors.borderSoft,
    paddingLeft: 8,
    marginBottom: 8,
  },
  cancelReason: {
    fontSize: 12,
    color: mobileTheme.colors.statusDangerText,
    marginBottom: 8,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  btn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  btnGreen: { backgroundColor: mobileTheme.colors.primary },
  btnRed:   { backgroundColor: mobileTheme.colors.statusDangerText },
  btnBlue:  { backgroundColor: mobileTheme.colors.statusInfoText },
  btnAmber: { backgroundColor: mobileTheme.colors.statusWarningBg },
  btnGray:  { borderWidth: 1, borderColor: mobileTheme.colors.border, backgroundColor: mobileTheme.colors.surface },
  btnTextWhite: { color: mobileTheme.colors.onPrimary, fontSize: 13, fontWeight: '600' },
  btnTextAmber: { color: mobileTheme.colors.statusWarningText, fontSize: 13, fontWeight: '600' },
  btnTextGray:  { color: mobileTheme.colors.textSecondary, fontSize: 13, fontWeight: '500' },
  ratedText: {
    marginTop: 8,
    fontSize: 12,
    color: mobileTheme.colors.statusWarningText,
    fontWeight: '600',
  },
  loadingRow: {
    alignItems: 'center',
    paddingVertical: 8,
  },
})
