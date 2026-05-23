import React from 'react'
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native'
import MapView, { Circle, Callout, Marker, Region } from 'react-native-maps'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { AppScreen } from '../../components/AppScreen'
import { mobileTheme } from '../../lib/theme'
import { fetchMapMarkers, fetchRadarLocations, radarKeys, MapMarker } from '../../lib/queries/radar'

const SOFIA_REGION: Region = {
  latitude: 42.6977,
  longitude: 23.3219,
  latitudeDelta: 0.18,
  longitudeDelta: 0.18,
}

function circleColor(count: number): string {
  if (count === 0) return mobileTheme.colors.border
  if (count < 3)  return '#86efac'
  if (count < 8)  return '#22c55e'
  return mobileTheme.colors.primary
}

function markerRadius(count: number): number {
  if (count === 0) return 200
  if (count < 3)  return 350
  if (count < 8)  return 500
  return 700
}

const PIN_COLOR: Record<MapMarker['type'], string> = {
  skill:      '#22c55e',
  tool:       '#3b82f6',
  food_share: '#f97316',
  event:      '#a855f7',
}

const TYPE_LABEL: Record<MapMarker['type'], string> = {
  skill:      'Skill',
  tool:       'Tool',
  food_share: 'Food',
  event:      'Event',
}

export default function RadarScreen() {
  const router = useRouter()
  const locationsQuery = useQuery({
    queryKey: radarKeys.locations(),
    queryFn: fetchRadarLocations,
  })
  const markersQuery = useQuery({
    queryKey: radarKeys.markers(),
    queryFn: fetchMapMarkers,
  })

  if (locationsQuery.isLoading) {
    return (
      <AppScreen backgroundColor={mobileTheme.colors.canvas}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={mobileTheme.colors.primary} />
        </View>
      </AppScreen>
    )
  }

  if (locationsQuery.isError) {
    return (
      <AppScreen backgroundColor={mobileTheme.colors.canvas}>
        <View style={styles.center}>
          <Text style={styles.errorText}>Could not load radar data.</Text>
          <TouchableOpacity style={styles.btn} onPress={() => void locationsQuery.refetch()}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </AppScreen>
    )
  }

  const locations = locationsQuery.data ?? []
  const markers   = markersQuery.isError ? [] : (markersQuery.data ?? [])

  const totalSkills = locations.reduce((sum, l) => sum + l.skillCount, 0)
  const activeCount = locations.filter((l) => l.skillCount > 0).length

  return (
    <AppScreen backgroundColor={mobileTheme.colors.canvas} edges={['top']}>
      <View style={styles.container}>
      {/* Stats bar */}
      <View style={styles.statsBar}>
        <Text style={styles.statsText}>
          <Text style={styles.statsNum}>{markers.length > 0 ? markers.length : totalSkills}</Text> listings across{' '}
          <Text style={styles.statsNum}>{activeCount}</Text> neighborhoods
        </Text>
      </View>

      {markersQuery.isError && (
        <View style={styles.markersError}>
          <Text style={styles.markersErrorText}>Listings unavailable — </Text>
          <TouchableOpacity onPress={() => void markersQuery.refetch()}>
            <Text style={[styles.markersErrorText, { textDecorationLine: 'underline' }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <MapView
        style={styles.map}
        initialRegion={SOFIA_REGION}
        showsUserLocation={false}
      >
        {locations.map((loc) => {
          const lat = parseFloat(loc.lat)
          const lng = parseFloat(loc.lng)
          if (isNaN(lat) || isNaN(lng)) return null

          return (
            <React.Fragment key={loc.id}>
              <Circle
                center={{ latitude: lat, longitude: lng }}
                radius={markerRadius(loc.skillCount)}
                fillColor={circleColor(loc.skillCount) + '33'}
                strokeColor={circleColor(loc.skillCount)}
                strokeWidth={1.5}
              />
              <Marker
                coordinate={{ latitude: lat, longitude: lng }}
                opacity={0}
              >
                <Callout
                  onPress={() => {
                    if (loc.skillCount > 0) {
                      router.push({ pathname: '/(app)/(tabs)/', params: { locationId: loc.id } })
                    }
                  }}
                >
                  <View style={styles.callout}>
                    <Text style={styles.calloutNeighborhood}>{loc.neighborhood}</Text>
                    <Text style={styles.calloutCity}>{loc.city}</Text>
                    {loc.skillCount > 0 ? (
                      <Text style={styles.calloutSkills}>
                        {loc.skillCount} skill{loc.skillCount !== 1 ? 's' : ''} available →
                      </Text>
                    ) : (
                      <Text style={styles.calloutEmpty}>No skills yet</Text>
                    )}
                  </View>
                </Callout>
              </Marker>
            </React.Fragment>
          )
        })}

        {markers.map((m) => (
          <Marker
            key={`${m.type}-${m.id}`}
            coordinate={{ latitude: m.lat, longitude: m.lng }}
          >
            {/* Custom pin: cross-platform color (pinColor is iOS-only on react-native-maps) */}
            <View style={[styles.pin, { backgroundColor: PIN_COLOR[m.type] }]} />
            <Callout>
              <View style={styles.callout}>
                <Text style={styles.calloutNeighborhood}>{m.title}</Text>
                <Text style={styles.calloutCity}>{m.neighborhood}</Text>
                <Text style={[styles.calloutSkills, { color: PIN_COLOR[m.type] }]}>
                  {TYPE_LABEL[m.type]}
                </Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* Legend */}
      <View style={styles.legend}>
        {[
          { color: '#22c55e', label: 'Skill' },
          { color: '#3b82f6', label: 'Tool' },
          { color: '#f97316', label: 'Food' },
          { color: '#a855f7', label: 'Event' },
        ].map(({ color, label }) => (
          <View key={label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: color }]} />
            <Text style={styles.legendLabel}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
    </AppScreen>
  )
}

const styles = StyleSheet.create({
  pin: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#fff',
  },
  container: {
    flex: 1,
    backgroundColor: mobileTheme.colors.canvas,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: mobileTheme.colors.canvas,
    padding: 24,
  },
  markersError: {
    flexDirection: 'row',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  markersErrorText: {
    fontSize: 12,
    color: '#92400e',
  },
  statsBar: {
    backgroundColor: mobileTheme.colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: mobileTheme.colors.borderSoft,
  },
  statsText: {
    fontSize: 13,
    color: mobileTheme.colors.textMuted,
    textAlign: 'center',
  },
  statsNum: {
    fontWeight: '700',
    color: mobileTheme.colors.textPrimary,
  },
  map: {
    flex: 1,
  },
  callout: {
    minWidth: 140,
    padding: 8,
  },
  calloutNeighborhood: {
    fontWeight: '700',
    fontSize: 13,
    color: mobileTheme.colors.textPrimary,
    marginBottom: 2,
  },
  calloutCity: {
    fontSize: 11,
    color: mobileTheme.colors.textSubtle,
    marginBottom: 4,
  },
  calloutSkills: {
    fontSize: 12,
    color: mobileTheme.colors.primary,
    fontWeight: '600',
  },
  calloutEmpty: {
    fontSize: 12,
    color: mobileTheme.colors.textSubtle,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: mobileTheme.colors.surface,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: mobileTheme.colors.borderSoft,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: 11,
    color: mobileTheme.colors.textMuted,
  },
  errorText: {
    fontSize: 14,
    color: '#dc2626',
    marginBottom: 12,
  },
  btn: {
    backgroundColor: mobileTheme.colors.primary,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  btnText: {
    color: mobileTheme.colors.onPrimary,
    fontWeight: '500',
    fontSize: 14,
  },
})
