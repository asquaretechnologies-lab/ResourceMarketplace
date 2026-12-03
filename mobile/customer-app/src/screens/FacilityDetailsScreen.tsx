import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Facility, FacilityReview, colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';

export const FacilityDetailsScreen: React.FC<{ route: any; navigation: any }> = ({
  route,
  navigation,
}) => {
  const facility: Facility = route.params.facility;
  const { isAuthenticated } = useAuth();
  const isParking = facility.facilityType === 'PARKING';

  const [selectedParkingId, setSelectedParkingId] = useState(
    facility.parkingAreas[0]?.parkingAreaId || ''
  );
  const [selectedResourceId, setSelectedResourceId] = useState(
    facility.resources[0]?.resourceId || ''
  );
  const [vehicleNumber, setVehicleNumber] = useState('KL 07 AB 1234');
  const [durationHours, setDurationHours] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [reviews, setReviews] = useState<FacilityReview[]>([]);

  useEffect(() => {
    api
      .getFacilityReviews(facility.facilityId)
      .then((res) => setReviews(res.data || []))
      .catch(() => {});
  }, [facility.facilityId]);

  const activeParking =
    facility.parkingAreas.find((p) => p.parkingAreaId === selectedParkingId) ||
    facility.parkingAreas[0];
  const activeResource =
    facility.resources.find((r) => r.resourceId === selectedResourceId) ||
    facility.resources[0];

  const hourlyRate = isParking
    ? activeParking?.pricePerHour || 30
    : activeResource?.pricePerHour || 1200;
  const baseAmount = hourlyRate * durationHours;
  const platformFee = Math.round(baseAmount * 0.1);
  const totalAmount = baseAmount + platformFee;

  const handleBook = async () => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please sign in on the Account tab to complete your booking.', [
        { text: 'Go to Login', onPress: () => navigation.navigate('Account') },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }

    setSubmitting(true);
    try {
      const start = new Date();
      const end = new Date(start.getTime() + durationHours * 3600000);
      const booking = await api.createBooking({
        facilityId: facility.facilityId,
        bookingType: facility.facilityType,
        startDateTime: start.toISOString(),
        endDateTime: end.toISOString(),
        parkingAreaId: isParking ? activeParking?.parkingAreaId : undefined,
        vehicleTypeId: isParking ? activeParking?.vehicleTypeId : undefined,
        resourceId: !isParking ? activeResource?.resourceId : undefined,
        vehicleNumber: isParking ? vehicleNumber.trim().toUpperCase() : undefined,
        quantity: 1,
      });

      Alert.alert('Booking Confirmed!', `Pass ${booking.bookingNumber} is ready in My Tickets.`, [
        { text: 'View QR Pass', onPress: () => navigation.navigate('MyTickets') },
      ]);
    } catch (err: any) {
      Alert.alert('Booking Failed', err?.message || 'Unable to create booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Image
        source={{
          uri:
            facility.photos[0] ||
            (isParking
              ? 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=800&q=80'
              : 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=800&q=80'),
        }}
        style={styles.banner}
      />

      <View style={styles.content}>
        <Text style={styles.title}>{facility.name}</Text>
        <Text style={styles.address}>
          {facility.address}, {facility.district}
        </Text>
        <Text style={styles.desc}>{facility.description}</Text>

        {/* Option selector */}
        <Text style={styles.sectionLabel}>
          {isParking ? 'Select Vehicle Parking Area' : 'Select Turf / Court'}
        </Text>

        {isParking
          ? facility.parkingAreas.map((pa) => {
              const selected = pa.parkingAreaId === activeParking?.parkingAreaId;
              return (
                <TouchableOpacity
                  key={pa.parkingAreaId}
                  style={[styles.optionCard, selected && styles.optionCardSelected]}
                  onPress={() => setSelectedParkingId(pa.parkingAreaId)}
                >
                  <View>
                    <Text style={styles.optionTitle}>{pa.vehicleTypeName}</Text>
                    <Text style={styles.optionSub}>{pa.availableCapacity} slots available</Text>
                  </View>
                  <Text style={styles.optionPrice}>₹{pa.pricePerHour}/hr</Text>
                </TouchableOpacity>
              );
            })
          : facility.resources.map((r) => {
              const selected = r.resourceId === activeResource?.resourceId;
              return (
                <TouchableOpacity
                  key={r.resourceId}
                  style={[styles.optionCard, selected && styles.optionCardSelected]}
                  onPress={() => setSelectedResourceId(r.resourceId)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitle}>{r.name}</Text>
                    <Text style={styles.optionSub}>{r.description}</Text>
                  </View>
                  <Text style={styles.optionPrice}>₹{r.pricePerHour}/hr</Text>
                </TouchableOpacity>
              );
            })}

        {isParking && (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.sectionLabel}>Vehicle Registration Number</Text>
            <TextInput
              style={styles.input}
              value={vehicleNumber}
              onChangeText={(t) => setVehicleNumber(t.toUpperCase())}
              placeholder="KL 07 AB 1234"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        )}

        {/* Duration Stepper */}
        <View style={styles.stepperRow}>
          <Text style={styles.sectionLabel}>Duration (Hours)</Text>
          <View style={styles.stepperControls}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => setDurationHours((h) => Math.max(1, h - 1))}
            >
              <Text style={styles.stepBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.stepVal}>{durationHours} hr</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => setDurationHours((h) => Math.min(24, h + 1))}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Price Summary */}
        <View style={styles.summaryBox}>
          <View style={styles.sumRow}>
            <Text style={styles.sumLabel}>Base ({durationHours} hr × ₹{hourlyRate})</Text>
            <Text style={styles.sumVal}>₹{baseAmount}</Text>
          </View>
          <View style={styles.sumRow}>
            <Text style={styles.sumLabel}>Platform Fee</Text>
            <Text style={styles.sumVal}>₹{platformFee}</Text>
          </View>
          <View style={[styles.sumRow, styles.sumTotalRow]}>
            <Text style={styles.sumTotalLabel}>Total Payable</Text>
            <Text style={styles.sumTotalVal}>₹{totalAmount}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.bookBtn, { backgroundColor: isParking ? colors.amber : colors.emerald }]}
          disabled={submitting}
          onPress={handleBook}
        >
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.bookBtnText}>CONFIRM BOOKING • ₹{totalAmount}</Text>
          )}
        </TouchableOpacity>

        {/* Customer Reviews */}
        <View style={styles.reviewsBox}>
          <Text style={styles.sectionLabel}>Customer Reviews ({reviews.length})</Text>
          {reviews.length === 0 ? (
            <Text style={styles.optionSub}>No reviews yet for this facility.</Text>
          ) : (
            reviews.map((rev) => (
              <View key={rev.reviewId} style={styles.reviewCard}>
                <View style={styles.sumRow}>
                  <Text style={styles.optionTitle}>{rev.reviewerName}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <Ionicons name="star" size={13} color={colors.amberLight} />
                    <Text style={{ color: colors.amberLight, fontWeight: '700', fontSize: 12 }}>
                      {rev.rating}.0
                    </Text>
                  </View>
                </View>
                <Text style={styles.reviewText}>{rev.comment}</Text>
              </View>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  banner: { width: '100%', height: 210 },
  content: { padding: 16, gap: 10 },
  title: { fontSize: 21, fontWeight: '800', color: colors.white },
  address: { fontSize: 13, color: colors.emeraldLight },
  desc: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginTop: 8 },
  optionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 14,
  },
  optionCardSelected: { borderColor: colors.emerald, backgroundColor: colors.emeraldBg },
  optionTitle: { color: colors.white, fontWeight: '700', fontSize: 14 },
  optionSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  optionPrice: { color: colors.amberLight, fontWeight: '800', fontSize: 15 },
  input: {
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 12,
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 6,
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.white, fontSize: 18, fontWeight: '800' },
  stepVal: { color: colors.white, fontSize: 15, fontWeight: '800', minWidth: 46, textAlign: 'center' },
  summaryBox: {
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
    marginTop: 8,
  },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sumLabel: { color: colors.textMuted, fontSize: 13 },
  sumVal: { color: colors.white, fontSize: 13, fontWeight: '600' },
  sumTotalRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, marginTop: 4 },
  sumTotalLabel: { color: colors.white, fontSize: 15, fontWeight: '800' },
  sumTotalVal: { color: colors.emeraldLight, fontSize: 18, fontWeight: '900' },
  bookBtn: {
    padding: 15,
    borderRadius: radii.md,
    alignItems: 'center',
    marginTop: 8,
  },
  bookBtnText: { color: colors.white, fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
  reviewsBox: { marginTop: 18, gap: 10 },
  reviewCard: {
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  reviewText: { color: colors.textSecondary, fontSize: 13 },
});

