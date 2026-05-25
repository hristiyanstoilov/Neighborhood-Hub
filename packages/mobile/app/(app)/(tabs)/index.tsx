import { useCallback, useEffect } from 'react'
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../../contexts/auth'
import SkillCard from '../../../components/SkillCard'
import { fetchNotifications, notificationsKeys } from '../../../lib/queries/notifications'
import { SkillsHeader } from './_components/_skills-header'
import { SkillsLoadingState } from './_components/_skills-loading-state'
import { SkillsEmptyState, SkillsErrorState } from './_components/_skills-list-states'
import { useSkillsTabState } from './_hooks/_use-skills-tab-state'
import { useTablet } from './_hooks/_useTablet'

export default function SkillListScreen() {
  const { user } = useAuth()
  const router = useRouter()
  const isTablet = useTablet()
  const { locationId: paramLocationId } = useLocalSearchParams<{ locationId?: string }>()

  const {
    search,
    showFilters,
    setShowFilters,
    filterCategoryId,
    filterLocationId,
    categories,
    locations,
    skills,
    hasMore,
    loadingMore,
    isRefreshing,
    isInitialLoading,
    isError,
    errorMessage,
    activeFilterCount,
    hasActiveFilters,
    handleSearchChange,
    handleCategoryChange,
    handleLocationChange,
    handleClearFilters,
    handleRefresh,
    handleLoadMore,
    retry,
  } = useSkillsTabState()

  // Apply location filter when navigating here from the Radar map
  useEffect(() => {
    if (paramLocationId) {
      handleLocationChange(paramLocationId)
    }
  }, [paramLocationId]) // eslint-disable-line react-hooks/exhaustive-deps

  const notificationsQuery = useQuery({
    queryKey: notificationsKeys.list(),
    queryFn: fetchNotifications,
    enabled: Boolean(user),
  })

  const unreadCount = notificationsQuery.data?.filter((n) => !n.isRead).length ?? 0

  // Refresh unread notification count when screen is focused
  useFocusEffect(
    useCallback(() => {
      if (!user) return
      if (notificationsQuery.isLoading) return
      void notificationsQuery.refetch()
    }, [notificationsQuery.isLoading, notificationsQuery.refetch, user])
  )


  const communityRow = (
    <View style={[styles.communityRow, isTablet && styles.communityRowTablet]}>
      <TouchableOpacity style={[styles.communityBtn, isTablet && styles.communityBtnTablet]} onPress={() => router.push('/(app)/events')}>
        <Text style={styles.communityBtnIcon}>📅</Text>
        <Text style={[styles.communityBtnLabel, isTablet && styles.communityBtnLabelTablet]}>Events</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.communityBtn, isTablet && styles.communityBtnTablet]} onPress={() => router.push('/(app)/drives')}>
        <Text style={styles.communityBtnIcon}>🫶</Text>
        <Text style={[styles.communityBtnLabel, isTablet && styles.communityBtnLabelTablet]}>Drives</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.communityBtn, isTablet && styles.communityBtnTablet]} onPress={() => router.push('/(app)/food')}>
        <Text style={styles.communityBtnIcon}>🍲</Text>
        <Text style={[styles.communityBtnLabel, isTablet && styles.communityBtnLabelTablet]}>Food</Text>
      </TouchableOpacity>
    </View>
  )

  const header = (
    <View>
      <SkillsHeader
        userExists={Boolean(user)}
        unreadCount={unreadCount}
      showFilters={showFilters}
      activeFilterCount={activeFilterCount}
      search={search}
      categories={categories}
      locations={locations}
      filterCategoryId={filterCategoryId}
      filterLocationId={filterLocationId}
      hasActiveFilters={hasActiveFilters}
      onSearchChange={handleSearchChange}
      onToggleFilters={() => setShowFilters((value) => !value)}
      onCategoryChange={handleCategoryChange}
      onLocationChange={handleLocationChange}
      onClearFilters={handleClearFilters}
      onOpenNotifications={() => router.push('/(app)/(tabs)/notifications')}
      onOpenChat={() => router.push('/(app)/chat')}
      onOpenRadar={() => router.push('/(app)/radar')}
      onOpenLogin={() => router.push('/(auth)/login')}
    />
      {communityRow}
    </View>
  )

  if (isInitialLoading) {
    return <SkillsLoadingState header={header} />
  }

  if (isError) {
    return (
      <SkillsErrorState
        message={errorMessage}
        header={header}
        onRetry={() => {
          void retry()
        }}
      />
    )
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={skills}
        keyExtractor={(item) => item.id}
        numColumns={isTablet ? 2 : 1}
        key={isTablet ? 'tablet' : 'phone'}
        columnWrapperStyle={isTablet ? styles.columnWrapper : undefined}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <SkillCard
            title={item.title}
            ownerName={item.ownerName}
            category={item.category}
            status={item.status}
            imageUrl={item.imageUrl}
            cardStyle={isTablet ? styles.skillCardTablet : undefined}
            onPress={() => router.push(`/(app)/skills/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          <SkillsEmptyState hasActiveFilters={hasActiveFilters} onClearFilters={handleClearFilters} />
        }
        ListFooterComponent={
          hasMore ? (
            <TouchableOpacity style={styles.loadMoreButton} onPress={handleLoadMore} disabled={loadingMore}>
              {loadingMore
                ? <ActivityIndicator color="#15803d" />
                : <Text style={styles.loadMoreText}>Load more</Text>
              }
            </TouchableOpacity>
          ) : null
        }
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => void handleRefresh()} tintColor="#15803d" />
        }
        contentContainerStyle={styles.list}
      />

      {/* FAB */}
      {user && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push('/(app)/skills/new')}
          activeOpacity={0.85}
        >
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  list: { paddingBottom: 24 },
  communityRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  communityRowTablet: {
    paddingHorizontal: 32,
    gap: 16,
  },
  communityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
    paddingVertical: 10,
  },
  communityBtnTablet: {
    paddingVertical: 14,
  },
  communityBtnIcon:  { fontSize: 16 },
  communityBtnLabel: { fontSize: 13, fontWeight: '600', color: '#374151' },
  communityBtnLabelTablet: { fontSize: 15 },
  columnWrapper: { gap: 8, paddingHorizontal: 16, marginVertical: 6 },
  skillCardTablet: { flex: 1, marginHorizontal: 0, marginVertical: 0 },
  loadMoreButton: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
    paddingVertical: 12,
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  loadMoreText: { color: '#15803d', fontWeight: '500', fontSize: 14 },

  // FAB
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#15803d',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  fabText: { color: '#fff', fontSize: 28, lineHeight: 32, fontWeight: '400' },
})