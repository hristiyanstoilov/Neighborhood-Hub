import { useState } from 'react'
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  TextInput,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { showAlert } from '../../../lib/show-alert'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '../../../contexts/auth'
import { apiFetch } from '../../../lib/api'
import { fetchToolDetail, toolsKeys } from '../../../lib/queries/tools'
import { TOOL_STATUS_COLORS, TOOL_STATUS_LABELS } from '../../../lib/format'

const CONDITION_LABELS: Record<string, string> = {
  new:  'New',
  good: 'Good',
  fair: 'Fair',
  worn: 'Worn',
}

function todayMidnight() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

function daysFromNow(n: number) {
  const d = todayMidnight()
  d.setDate(d.getDate() + n)
  return d
}

function toLocalDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function ToolDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { user } = useAuth()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [showReserveForm, setShowReserveForm] = useState(false)
  const [startDate, setStartDate] = useState<Date>(todayMidnight)
  const [endDate, setEndDate]     = useState<Date>(() => daysFromNow(7))
  const [showStartPicker, setShowStartPicker] = useState(false)
  const [showEndPicker, setShowEndPicker]     = useState(false)
  const [reserveNotes, setReserveNotes] = useState('')

  const toolQuery = useQuery({
    queryKey: toolsKeys.detail(id ?? ''),
    queryFn:  () => fetchToolDetail(id as string),
    enabled:  Boolean(id),
  })

  const reserveMutation = useMutation({
    mutationFn: async ({ toolId, startDate: start, endDate: end, notes }: { toolId: string; startDate: string; endDate: string; notes?: string }) => {
      const res = await apiFetch('/api/tool-reservations', {
        method: 'POST',
        body: JSON.stringify({ toolId, startDate: start, endDate: end, notes }),
      })
      const json = await res.json()
      if (!res.ok) {
        const ERROR_MESSAGES: Record<string, string> = {
          TOOL_NOT_AVAILABLE:      'This tool is no longer available.',
          CANNOT_RESERVE_OWN_TOOL: 'You cannot reserve your own tool.',
          DUPLICATE_RESERVATION:   'You already have an active reservation for this tool.',
          UNVERIFIED_EMAIL:        'Please verify your email first.',
          VALIDATION_ERROR:        'Invalid dates. Please check your input.',
          TOO_MANY_REQUESTS:       'Too many requests. Please wait.',
          BLOCKED:                 'You cannot interact with this user.',
          TOOL_NOT_FOUND:          'This tool no longer exists.',
        }
        throw new Error(ERROR_MESSAGES[json.error] ?? 'Something went wrong.')
      }
      return json.data
    },
    onSuccess: () => {
      setShowReserveForm(false)
      setStartDate(todayMidnight())
      setEndDate(daysFromNow(7))
      setReserveNotes('')
      queryClient.invalidateQueries({ queryKey: toolsKeys.all })
      showAlert('Reservation sent!', 'Your request has been sent to the owner.', [
        { text: 'OK', onPress: () => router.back() },
      ])
    },
    onError: (err: Error) => {
      if (err.message === 'This tool is no longer available.') toolQuery.refetch()
      showAlert('Could not reserve', err.message)
    },
  })

  function handleReservePress() {
    if (!user) {
      showAlert('Login required', 'Please log in to reserve tools.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/(auth)/login' as never) },
      ])
      return
    }
    if (!user.emailVerifiedAt) {
      showAlert('Email not verified', 'Please verify your email before reserving tools.')
      return
    }
    setShowReserveForm(true)
  }

  function handleSubmitReservation() {
    if (endDate <= startDate) {
      showAlert('Invalid dates', 'End date must be after the start date.')
      return
    }
    const start = toLocalDateString(startDate)
    const end   = toLocalDateString(endDate)
    reserveMutation.mutate({ toolId: tool.id, startDate: start, endDate: end, notes: reserveNotes || undefined })
  }

  function openStartPicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: startDate,
        mode: 'date',
        minimumDate: todayMidnight(),
        onChange: (event, selected) => {
          if (event.type === 'set' && selected) setStartDate(selected)
        },
      })
      return
    }
    setShowEndPicker(false)
    setShowStartPicker((v) => !v)
  }

  function openEndPicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: endDate,
        mode: 'date',
        minimumDate: startDate,
        onChange: (event, selected) => {
          if (event.type === 'set' && selected) setEndDate(selected)
        },
      })
      return
    }
    setShowStartPicker(false)
    setShowEndPicker((v) => !v)
  }

  function onStartChange(_event: DateTimePickerEvent, selected?: Date) {
    setShowStartPicker(false)
    if (selected) setStartDate(selected)
  }

  function onEndChange(_event: DateTimePickerEvent, selected?: Date) {
    setShowEndPicker(false)
    if (selected) setEndDate(selected)
  }

  if (toolQuery.isLoading) {
    return (
      <View style={styles.centerFull}>
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    )
  }

  if (toolQuery.isError || !toolQuery.data) {
    return (
      <View style={styles.centerFull}>
        <Text style={styles.errorText}>Could not load this tool.</Text>
        <TouchableOpacity onPress={() => void toolQuery.refetch()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const tool = toolQuery.data
  const isOwner    = user?.id === tool.ownerId
  const isAvailable = tool.status === 'available'
  const statusStyle = TOOL_STATUS_COLORS[tool.status] ?? TOOL_STATUS_COLORS.available
  const statusLabel = TOOL_STATUS_LABELS[tool.status] ?? tool.status

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Back */}
      <TouchableOpacity onPress={() => router.back()} style={styles.backRow}>
        <Ionicons name="arrow-back" size={20} color="#6b7280" />
        <Text style={styles.backText}>Tools</Text>
      </TouchableOpacity>

      {/* Image */}
      {tool.imageUrl && (
        <Image source={{ uri: tool.imageUrl }} style={styles.image} />
      )}

      {/* Title + status */}
      <View style={styles.titleRow}>
        <Text style={styles.title}>{tool.title}</Text>
        <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
          <Text style={[styles.statusText, { color: statusStyle.text }]}>{statusLabel}</Text>
        </View>
      </View>

      {/* Description */}
      {tool.description && (
        <Text style={styles.description}>{tool.description}</Text>
      )}

      {/* Details grid */}
      <View style={styles.detailsGrid}>
        <DetailRow label="Condition"  value={tool.condition ? (CONDITION_LABELS[tool.condition] ?? tool.condition) : '—'} />
        <DetailRow label="Category"   value={tool.categoryLabel ?? '—'} />
        <DetailRow
          label="Location"
          value={tool.locationNeighborhood ? `${tool.locationNeighborhood}, ${tool.locationCity}` : '—'}
        />
        <DetailRow label="Listed by"  value={tool.ownerName ?? 'Anonymous'} />
      </View>

      {/* Actions */}
      {!isOwner && (
        <View style={styles.actionArea}>
          {isAvailable ? (
            <>
              {!showReserveForm ? (
                <TouchableOpacity style={styles.reserveBtn} onPress={handleReservePress} activeOpacity={0.8}>
                  <Text style={styles.reserveBtnText}>Reserve this tool</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.reserveForm}>
                  <Text style={styles.formTitle}>Select reservation dates</Text>

                  {/* Start date */}
                  <Text style={styles.dateLabel}>Start date</Text>
                  {Platform.OS === 'web' ? (
                    <DateTimePicker
                      value={startDate}
                      mode="date"
                      minimumDate={todayMidnight()}
                      onChange={(_, selected) => { if (selected) setStartDate(selected) }}
                    />
                  ) : (
                    <>
                      <TouchableOpacity style={styles.dateTrigger} onPress={openStartPicker}>
                        <Text style={styles.dateTriggerText}>{toLocalDateString(startDate)}</Text>
                        <Ionicons name="calendar-outline" size={16} color="#6b7280" />
                      </TouchableOpacity>
                      {showStartPicker && Platform.OS === 'ios' && (
                        <DateTimePicker value={startDate} mode="date" minimumDate={todayMidnight()} onChange={onStartChange} />
                      )}
                    </>
                  )}

                  {/* End date */}
                  <Text style={[styles.dateLabel, { marginTop: 12 }]}>End date</Text>
                  {Platform.OS === 'web' ? (
                    <DateTimePicker
                      value={endDate}
                      mode="date"
                      minimumDate={startDate}
                      onChange={(_, selected) => { if (selected) setEndDate(selected) }}
                    />
                  ) : (
                    <>
                      <TouchableOpacity style={styles.dateTrigger} onPress={openEndPicker}>
                        <Text style={styles.dateTriggerText}>{toLocalDateString(endDate)}</Text>
                        <Ionicons name="calendar-outline" size={16} color="#6b7280" />
                      </TouchableOpacity>
                      {showEndPicker && Platform.OS === 'ios' && (
                        <DateTimePicker value={endDate} mode="date" minimumDate={startDate} onChange={onEndChange} />
                      )}
                    </>
                  )}

                  {/* Notes */}
                  <Text style={[styles.dateLabel, { marginTop: 12 }]}>Notes (optional)</Text>
                  <TextInput
                    style={styles.notesInput}
                    value={reserveNotes}
                    onChangeText={setReserveNotes}
                    placeholder="Any notes for the owner…"
                    multiline
                    numberOfLines={3}
                  />

                  {/* Submit */}
                  <TouchableOpacity
                    style={[styles.reserveBtn, reserveMutation.isPending && styles.reserveBtnDisabled]}
                    onPress={handleSubmitReservation}
                    disabled={reserveMutation.isPending}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.reserveBtnText}>
                      {reserveMutation.isPending ? 'Sending…' : 'Send request'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.cancelFormBtn} onPress={() => setShowReserveForm(false)}>
                    <Text style={styles.cancelFormBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          ) : (
            <Text style={styles.unavailableText}>This tool is currently not available for reservation.</Text>
          )}
        </View>
      )}
    </ScrollView>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  scroll:              { flex: 1, backgroundColor: '#f9fafb' },
  content:             { paddingBottom: 40 },
  centerFull:          { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText:         { fontSize: 15, color: '#6b7280' },
  errorText:           { fontSize: 15, color: '#6b7280', marginBottom: 16, textAlign: 'center' },
  backBtn:             { paddingHorizontal: 20, paddingVertical: 8, backgroundColor: '#f3f4f6', borderRadius: 8 },
  backBtnText:         { fontSize: 14, color: '#374151', fontWeight: '500' },
  backRow:             { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 16, paddingTop: 56 },
  backText:            { fontSize: 14, color: '#6b7280' },
  image:               { width: '100%', height: 220 },
  titleRow:            { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: 16, gap: 12 },
  title:               { flex: 1, fontSize: 20, fontWeight: '700', color: '#111827' },
  statusBadge:         { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  statusText:          { fontSize: 12, fontWeight: '600' },
  description:         { paddingHorizontal: 16, fontSize: 14, color: '#4b5563', lineHeight: 22, marginBottom: 8 },
  detailsGrid:         { margin: 16, backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#e5e7eb' },
  detailRow:           { flexDirection: 'row', justifyContent: 'space-between', padding: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  detailLabel:         { fontSize: 13, color: '#9ca3af', fontWeight: '500' },
  detailValue:         { fontSize: 13, color: '#111827', fontWeight: '500', maxWidth: '60%', textAlign: 'right' },
  actionArea:          { marginHorizontal: 16, marginTop: 8 },
  reserveBtn:          { backgroundColor: '#15803d', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  reserveBtnDisabled:  { opacity: 0.6 },
  reserveBtnText:      { color: '#fff', fontSize: 16, fontWeight: '600' },
  unavailableText:     { textAlign: 'center', fontSize: 14, color: '#9ca3af', paddingVertical: 12 },
  reserveForm:         { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e5e7eb', gap: 4 },
  formTitle:           { fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 8 },
  dateLabel:           { fontSize: 13, color: '#6b7280', fontWeight: '500', marginBottom: 4 },
  dateTrigger:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#f9fafb' },
  dateTriggerText:     { fontSize: 14, color: '#111827' },
  notesInput:          { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827', backgroundColor: '#f9fafb', textAlignVertical: 'top', minHeight: 72 },
  cancelFormBtn:       { alignItems: 'center', paddingVertical: 10, marginTop: 4 },
  cancelFormBtnText:   { fontSize: 14, color: '#6b7280' },
})
