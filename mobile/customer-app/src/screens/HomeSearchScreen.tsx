import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Facility, colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';

interface Props {
  navigation: any;
}

const CATEGORIES: { key: 'ALL' | 'PARKING' | 'SPORTS' | 'RENTAL'; label: string; icon: any }[] = [
  { key: 'ALL', label: 'All', icon: 'apps' },
  { key: 'RENTAL', label: 'Rentals', icon: 'bicycle' },
  { key: 'PARKING', label: 'Parking', icon: 'car' },
  { key: 'SPORTS', label: 'Sports', icon: 'football' },
];

const DISTRICTS = ['', 'Ernakulam', 'Thrissur', 'Trivandrum'];

export const HomeSearchScreen: React.FC<Props> = ({ navigation }) => {
  const [category, setCategory] = useState<'ALL' | 'PARKING' | 'SPORTS' | 'RENTAL'>('ALL');
  const [district, setDistrict] = useState('');
  const [keyword, setKeyword] = useState('');
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFacilities = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await api.searchFacilities({
          keyword: keyword.trim() || undefined,
          facilityType: category === 'ALL' ? undefined : category,
          district: district || undefined,
        });
        setFacilities(data);
      } catch (err: any) {
        setError(err?.message || 'Unable to load facilities.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [category, district, keyword]
  );

  useEffect(() => {
    fetchFacilities();
  }, [category, district]);

  const handleOpenFacility = (facility: Facility) => {
    if (facility.facilityType === 'RENTAL') {
      navigation.navigate('RentalBooking', { facility });
    } else {
      navigation.navigate('FacilityDetails', { facility });
    }
  };

  const renderCard = ({ item }: { item: Facility }) => {
    const isRental = item.facilityType === 'RENTAL';
    const isParking = item.facilityType === 'PARKING';
    const photo =
      item.photos?.[0] ||
      (isRental
        ? 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80'
        : isParking
        ? 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=800&q=80'
        : 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=800&q=80');

    const badgeColor = isRental ? colors.skyLight : isParking ? colors.amberLight : colors.emeraldLight;
    const badgeBg = isRental ? colors.skyBg : isParking ? colors.amberBg : colors.emeraldBg;

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.card}
        onPress={() => handleOpenFacility(item)}
      >
        <View style={styles.imageWrap}>
          <Image source={{ uri: photo }} style={styles.image} />
          <View style={[styles.badge, { backgroundColor: badgeBg, borderColor: badgeColor }]}>
            <Text style={[styles.badgeText, { color: badgeColor }]}>
              {isRental ? '2W & 4W RENTALS' : isParking ? 'PARKING' : 'SPORTS TURF'}
            </Text>
          </View>
          <View style={styles.ratingPill}>
            <Ionicons name="star" size={12} color={colors.amberLight} />
            <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{item.name}</Text>
          <View style={styles.row}>
            <Ionicons name="location-outline" size={13} color={colors.emerald} />
            <Text style={styles.cardSub} numberOfLines={1}>
              {item.landmark || item.address}, {item.district}
            </Text>
          </View>

          {isParking && item.parkingAreas.length > 0 && (
            <View style={styles.rateBox}>
              {item.parkingAreas.slice(0, 2).map((pa) => (
                <View key={pa.parkingAreaId} style={styles.rateRow}>
                  <Text style={styles.rateName}>{pa.vehicleTypeName}</Text>
                  <Text style={styles.rateMeta}>{pa.availableCapacity} left</Text>
                  <Text style={styles.ratePrice}>₹{pa.pricePerHour}/hr</Text>
                </View>
              ))}
            </View>
          )}

          {!isParking && item.resources.length > 0 && (
            <View style={styles.rateBox}>
              {item.resources.slice(0, 2).map((r) => (
                <View key={r.resourceId} style={styles.rateRow}>
                  <Text style={styles.rateName} numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text style={styles.ratePrice}>
                    ₹{r.pricePerHour}/{isRental ? 'day' : 'hr'}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.cardFooter}>
            <Text style={styles.hoursText}>
              {item.is24Hours ? 'Open 24 Hours' : `${item.openingTime} - ${item.closingTime}`}
            </Text>
            <View style={[styles.ctaPill, { backgroundColor: isRental ? colors.sky : isParking ? colors.amber : colors.emerald }]}>
              <Text style={styles.ctaText}>{isRental ? 'Rent Vehicle' : 'Book Now'}</Text>
              <Ionicons name="arrow-forward" size={13} color={colors.white} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>
            PLAY<Text style={{ color: colors.emerald }}>&</Text>PARK
          </Text>
          <Text style={styles.subtitle}>Kerala Parking, Turfs & 2W/4W Rentals</Text>
        </View>
      </View>

      {/* Search Box */}
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search Aluva Station, Fort Kochi, Kakkanad..."
          placeholderTextColor={colors.textMuted}
          value={keyword}
          onChangeText={setKeyword}
          onSubmitEditing={() => fetchFacilities()}
          returnKeyType="search"
        />
        <TouchableOpacity style={styles.searchBtn} onPress={() => fetchFacilities()}>
          <Text style={styles.searchBtnText}>Go</Text>
        </TouchableOpacity>
      </View>

      {/* Category Pills */}
      <View style={styles.chipsRow}>
        {CATEGORIES.map((c) => {
          const active = category === c.key;
          return (
            <TouchableOpacity
              key={c.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setCategory(c.key)}
            >
              <Ionicons
                name={c.icon}
                size={14}
                color={active ? colors.white : colors.textMuted}
              />
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* District Pills */}
      <View style={styles.districtRow}>
        {DISTRICTS.map((d) => {
          const active = district === d;
          return (
            <TouchableOpacity
              key={d || 'ALL'}
              style={[styles.distChip, active && styles.distChipActive]}
              onPress={() => setDistrict(d)}
            >
              <Text style={[styles.distText, active && styles.distTextActive]}>
                {d || 'All Kerala'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => fetchFacilities()}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.emerald} />
          <Text style={styles.loadingText}>Finding facilities near you...</Text>
        </View>
      ) : (
        <FlatList
          data={facilities}
          keyExtractor={(item) => item.facilityId}
          renderItem={renderCard}
          contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchFacilities(true)}
              tintColor={colors.emerald}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>No matching facilities found</Text>
              <Text style={styles.emptySub}>Try another keyword or switch category.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  brand: { fontSize: 22, fontWeight: '900', color: colors.white, letterSpacing: 1 },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  searchInput: { flex: 1, color: colors.white, fontSize: 14, paddingVertical: 6 },
  searchBtn: {
    backgroundColor: colors.emerald,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.sm,
  },
  searchBtnText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  chipsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 8,
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.emerald, borderColor: colors.emerald },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  chipTextActive: { color: colors.white },
  districtRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 10,
    gap: 8,
  },
  distChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  distChipActive: { borderColor: colors.skyLight, backgroundColor: colors.skyBg },
  distText: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  distTextActive: { color: colors.skyLight },
  errorBox: {
    margin: 16,
    padding: 12,
    borderRadius: radii.md,
    backgroundColor: colors.dangerBg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorText: { color: colors.dangerLight, fontSize: 13, flex: 1 },
  retryText: { color: colors.white, fontWeight: '800', marginLeft: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  loadingText: { color: colors.textMuted, marginTop: 10, fontSize: 13 },
  emptyTitle: { color: colors.white, fontSize: 16, fontWeight: '700' },
  emptySub: { color: colors.textMuted, fontSize: 13, marginTop: 4 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  imageWrap: { height: 155, position: 'relative' },
  image: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  badgeText: { fontSize: 10, fontWeight: '800' },
  ratingPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(9,13,22,0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  ratingText: { color: colors.white, fontSize: 11, fontWeight: '700' },
  cardBody: { padding: 14, gap: 8 },
  cardTitle: { color: colors.white, fontSize: 16, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardSub: { color: colors.textMuted, fontSize: 12, flex: 1 },
  rateBox: {
    backgroundColor: colors.bg,
    borderRadius: radii.sm,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rateName: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', flex: 1 },
  rateMeta: { color: colors.emeraldLight, fontSize: 11, marginHorizontal: 8 },
  ratePrice: { color: colors.amberLight, fontSize: 13, fontWeight: '800' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  hoursText: { color: colors.textMuted, fontSize: 11 },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.sm,
  },
  ctaText: { color: colors.white, fontSize: 12, fontWeight: '800' },
});

