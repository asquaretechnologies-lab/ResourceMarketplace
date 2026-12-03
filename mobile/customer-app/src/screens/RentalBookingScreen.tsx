import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Facility, PublicRentalVehicle, FacilityReview, colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';

export const RentalBookingScreen: React.FC<{ route: any; navigation: any }> = ({
  route,
  navigation,
}) => {
  const facility: Facility = route.params.facility;
  const { isAuthenticated } = useAuth();

  const [wheelerFilter, setWheelerFilter] = useState<'ALL' | '2W' | '4W'>('ALL');
  const [days, setDays] = useState(1);
  const [vehicles, setVehicles] = useState<PublicRentalVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState('');
  const [withDriver, setWithDriver] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [dlNumber, setDlNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviews, setReviews] = useState<FacilityReview[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const start = new Date();
        const end = new Date(start.getTime() + days * 86400000);
        const list = await api.getPublicFacilityVehicles(facility.facilityId, {
          startDateTime: start.toISOString(),
          endDateTime: end.toISOString(),
          wheelerType: wheelerFilter,
        });
        if (!active) return;
        setVehicles(list);
        const firstAvail = list.find((v) => v.isAvailableForDates) || list[0];
        setSelectedId(firstAvail?.vehicleId || '');
      } catch (err: any) {
        if (active) Alert.alert('Error', err?.message || 'Unable to load vehicles.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [facility.facilityId, wheelerFilter, days]);

  useEffect(() => {
    api
      .getFacilityReviews(facility.facilityId)
      .then((res) => setReviews(res.data || []))
      .catch(() => {});
  }, [facility.facilityId]);

  const selected = vehicles.find((v) => v.vehicleId === selectedId) || null;
  const rentSubtotal = selected ? selected.pricePerDay * days : 0;
  const driverFee = withDriver && selected?.wheelerType === '4W' ? days * 800 : 0;
  const deliveryFee = deliveryMode && facility.offersDelivery ? facility.deliveryFeeFlat || 150 : 0;
  const totalPayable = rentSubtotal + driverFee + deliveryFee;

  const handleConfirm = async () => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Sign in on the Account tab to book a vehicle.', [
        { text: 'Go to Login', onPress: () => navigation.navigate('Account') },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }
    if (!selected || !selected.isAvailableForDates) {
      Alert.alert('Select Vehicle', 'Please choose an available vehicle.');
      return;
    }
    if (deliveryMode && !deliveryAddress.trim()) {
      Alert.alert('Address Needed', 'Please enter your hotel or doorstep delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const start = new Date();
      const end = new Date(start.getTime() + days * 86400000);
      const booking = await api.createCustomerRentalBooking({
        facilityId: facility.facilityId,
        vehicleId: selected.vehicleId,
        startDateTime: start.toISOString(),
        endDateTime: end.toISOString(),
        withDriver: selected.wheelerType === '4W' ? withDriver : false,
        pickupMode: deliveryMode ? 1 : 0,
        pickupAddress: deliveryMode ? deliveryAddress.trim() : undefined,
        dropMode: deliveryMode ? 1 : 0,
        dropAddress: deliveryMode ? deliveryAddress.trim() : undefined,
        drivingLicenceNumber: dlNumber.trim() || undefined,
        customerPhone: phone.trim() || undefined,
      });

      Alert.alert('Rental Confirmed!', `Booking ${booking.bookingNumber} is ready in My Tickets.`, [
        { text: 'View QR Pass', onPress: () => navigation.navigate('MyTickets') },
      ]);
    } catch (err: any) {
      Alert.alert('Booking Failed', err?.message || 'Unable to book vehicle.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
      <View>
        <Text style={styles.title}>{facility.name}</Text>
        <Text style={styles.sub}>
          {facility.address}, {facility.district}
        </Text>
      </View>

      {/* 2W / 4W Filter */}
      <View style={styles.filterRow}>
        {(['ALL', '2W', '4W'] as const).map((tab) => {
          const active = wheelerFilter === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.filterBtn, active && styles.filterBtnActive]}
              onPress={() => setWheelerFilter(tab)}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {tab === 'ALL' ? 'All Fleet' : tab === '2W' ? '2-Wheelers' : '4-Wheelers'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Trip Days Stepper */}
      <View style={styles.cardRow}>
        <Text style={styles.label}>Rental Duration (Days)</Text>
        <View style={styles.stepper}>
          <TouchableOpacity style={styles.stepBtn} onPress={() => setDays((d) => Math.max(1, d - 1))}>
            <Text style={styles.stepTxt}>-</Text>
          </TouchableOpacity>
          <Text style={styles.stepVal}>{days} day{days > 1 ? 's' : ''}</Text>
          <TouchableOpacity style={styles.stepBtn} onPress={() => setDays((d) => Math.min(30, d + 1))}>
            <Text style={styles.stepTxt}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Vehicles List */}
      <Text style={styles.sectionTitle}>Available Vehicles ({vehicles.length})</Text>
      {loading ? (
        <ActivityIndicator color={colors.skyLight} />
      ) : vehicles.length === 0 ? (
        <Text style={styles.sub}>No vehicles listed in this category yet.</Text>
      ) : (
        vehicles.map((v) => {
          const isSel = v.vehicleId === selectedId;
          return (
            <TouchableOpacity
              key={v.vehicleId}
              disabled={!v.isAvailableForDates}
              style={[
                styles.vehCard,
                isSel && styles.vehCardSelected,
                !v.isAvailableForDates && { opacity: 0.45 },
              ]}
              onPress={() => setSelectedId(v.vehicleId)}
            >
              <View style={styles.between}>
                <View>
                  <Text style={styles.vehCat}>
                    {v.wheelerType === '2W' ? '2-WHEELER' : '4-WHEELER'} • {v.category}
                  </Text>
                  <Text style={styles.vehTitle}>
                    {v.make} {v.model}
                  </Text>
                  <Text style={styles.vehMeta}>
                    {v.registrationNumber} • {v.transmission} • {v.fuelType}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.price}>₹{v.pricePerDay}/day</Text>
                  <Text style={styles.deposit}>Deposit ₹{v.securityDepositAmount}</Text>
                </View>
              </View>
              <Text style={styles.perks}>
                {v.freeKmPerDay || 150} km/day free
                {v.wheelerType === '2W' && v.helmetIncluded ? ' • 2 Free Helmets' : ''}
                {!v.isAvailableForDates ? ' • BOOKED' : ' • AVAILABLE'}
              </Text>
            </TouchableOpacity>
          );
        })
      )}

      {/* Rental Options */}
      {selected?.wheelerType === '4W' && facility.offersDriver && (
        <View style={styles.cardRow}>
          <Text style={styles.label}>Include Chauffeur (+₹800/day)</Text>
          <Switch value={withDriver} onValueChange={setWithDriver} thumbColor={colors.emerald} />
        </View>
      )}

      {facility.offersDelivery && (
        <View style={styles.cardRow}>
          <Text style={styles.label}>Doorstep Delivery (+₹{facility.deliveryFeeFlat || 150})</Text>
          <Switch value={deliveryMode} onValueChange={setDeliveryMode} thumbColor={colors.skyLight} />
        </View>
      )}

      {deliveryMode && (
        <TextInput
          style={styles.input}
          placeholder="Hotel / Railway Station Delivery Address *"
          placeholderTextColor={colors.textMuted}
          value={deliveryAddress}
          onChangeText={setDeliveryAddress}
        />
      )}

      <TextInput
        style={styles.input}
        placeholder="Driving Licence Number (e.g. KL07 20220012345)"
        placeholderTextColor={colors.textMuted}
        value={dlNumber}
        onChangeText={setDlNumber}
      />

      <TextInput
        style={styles.input}
        placeholder="WhatsApp / Contact Phone (+91...)"
        placeholderTextColor={colors.textMuted}
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />

      {/* Price Summary */}
      <View style={styles.summary}>
        <View style={styles.between}>
          <Text style={styles.sub}>Rent ({days} day{days > 1 ? 's' : ''})</Text>
          <Text style={styles.val}>₹{rentSubtotal}</Text>
        </View>
        {driverFee > 0 && (
          <View style={styles.between}>
            <Text style={styles.sub}>Driver Charge</Text>
            <Text style={styles.val}>₹{driverFee}</Text>
          </View>
        )}
        {deliveryFee > 0 && (
          <View style={styles.between}>
            <Text style={styles.sub}>Delivery Fee</Text>
            <Text style={styles.val}>₹{deliveryFee}</Text>
          </View>
        )}
        <View style={[styles.between, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, marginTop: 4 }]}>
          <Text style={styles.totalLabel}>Total Rental Payable</Text>
          <Text style={styles.totalVal}>₹{totalPayable}</Text>
        </View>
        {selected && (
          <Text style={styles.depositNote}>
            Refundable Security Deposit: ₹{selected.securityDepositAmount} (collected at pickup)
          </Text>
        )}
      </View>

      <TouchableOpacity
        style={styles.ctaBtn}
        disabled={submitting || !selected?.isAvailableForDates}
        onPress={handleConfirm}
      >
        {submitting ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.ctaText}>CONFIRM VEHICLE RENTAL • ₹{totalPayable}</Text>
        )}
      </TouchableOpacity>

      {/* Reviews */}
      <Text style={styles.sectionTitle}>Customer Reviews ({reviews.length})</Text>
      {reviews.map((r) => (
        <View key={r.reviewId} style={styles.vehCard}>
          <View style={styles.between}>
            <Text style={styles.vehTitle}>{r.reviewerName}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Ionicons name="star" size={13} color={colors.amberLight} />
              <Text style={{ color: colors.amberLight, fontWeight: '700' }}>{r.rating}.0</Text>
            </View>
          </View>
          <Text style={styles.sub}>{r.comment}</Text>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 21, fontWeight: '800', color: colors.white },
  sub: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  filterBtnActive: { backgroundColor: colors.skyBg, borderColor: colors.skyLight },
  filterText: { color: colors.textMuted, fontWeight: '700', fontSize: 12 },
  filterTextActive: { color: colors.white },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { color: colors.textSecondary, fontWeight: '700', fontSize: 13 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTxt: { color: colors.white, fontWeight: '800', fontSize: 17 },
  stepVal: { color: colors.white, fontWeight: '800', fontSize: 14, minWidth: 52, textAlign: 'center' },
  sectionTitle: { color: colors.white, fontSize: 15, fontWeight: '800', marginTop: 4 },
  vehCard: {
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  vehCardSelected: { borderColor: colors.skyLight, backgroundColor: colors.skyBg },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vehCat: { color: colors.skyLight, fontSize: 10, fontWeight: '800' },
  vehTitle: { color: colors.white, fontSize: 15, fontWeight: '800' },
  vehMeta: { color: colors.textMuted, fontSize: 12 },
  price: { color: colors.amberLight, fontSize: 16, fontWeight: '900' },
  deposit: { color: colors.textMuted, fontSize: 11 },
  perks: { color: colors.emeraldLight, fontSize: 11, fontWeight: '600' },
  input: {
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 12,
    color: colors.white,
    fontSize: 14,
  },
  summary: {
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  val: { color: colors.white, fontWeight: '700', fontSize: 13 },
  totalLabel: { color: colors.white, fontWeight: '800', fontSize: 15 },
  totalVal: { color: colors.emeraldLight, fontWeight: '900', fontSize: 18 },
  depositNote: { color: colors.amberLight, fontSize: 11, marginTop: 4 },
  ctaBtn: {
    backgroundColor: colors.sky,
    padding: 15,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  ctaText: { color: colors.white, fontWeight: '900', fontSize: 14 },
});

