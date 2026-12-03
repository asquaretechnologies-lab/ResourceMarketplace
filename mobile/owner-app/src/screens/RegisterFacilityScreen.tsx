import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CreateFacilityPayload, colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';
import { useOwnerAuth } from '../context/AuthContext';

export const RegisterFacilityScreen: React.FC = () => {
  const { refreshFacilities } = useOwnerAuth();
  const [facilityType, setFacilityType] = useState<'RENTAL' | 'PARKING' | 'SPORTS'>('RENTAL');
  const [rentalCategory, setRentalCategory] = useState<'TWO_WHEELER' | 'FOUR_WHEELER' | 'BOTH'>('TWO_WHEELER');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('Ernakulam');
  const [landmark, setLandmark] = useState('');
  const [contactPhone, setContactPhone] = useState('+91 98471 23456');
  const [upiVpa, setUpiVpa] = useState('keralarides@okaxis');

  // Dynamic fields
  const [twoWheelerRate, setTwoWheelerRate] = useState('650');
  const [twoWheelerDeposit, setTwoWheelerDeposit] = useState('1000');
  const [fourWheelerRate, setFourWheelerRate] = useState('2400');
  const [fourWheelerDeposit, setFourWheelerDeposit] = useState('4000');
  const [offersDriver, setOffersDriver] = useState(true);
  const [offersDelivery, setOffersDelivery] = useState(true);
  const [carCap, setCarCap] = useState('30');
  const [carHourly, setCarHourly] = useState('30');
  const [turfHourly, setTurfHourly] = useState('1200');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || !address.trim()) {
      Alert.alert('Missing Fields', 'Please enter Facility Name and Address.');
      return;
    }

    const rentalPlans: CreateFacilityPayload['rentalPlans'] = [];
    if (facilityType === 'RENTAL') {
      if (rentalCategory === 'TWO_WHEELER' || rentalCategory === 'BOTH') {
        rentalPlans.push({
          name: '2-Wheeler Daily Plan',
          pricePerDay: Number(twoWheelerRate) || 650,
          pricePerHour: 70,
          securityDepositAmount: Number(twoWheelerDeposit) || 1000,
          freeKmPerDay: 150,
          extraKmCharge: 3,
          helmetIncluded: true,
          fuelPolicy: 'SAME_TO_SAME',
        });
      }
      if (rentalCategory === 'FOUR_WHEELER' || rentalCategory === 'BOTH') {
        rentalPlans.push({
          name: '4-Wheeler Daily Plan',
          pricePerDay: Number(fourWheelerRate) || 2400,
          pricePerHour: 220,
          securityDepositAmount: Number(fourWheelerDeposit) || 4000,
          freeKmPerDay: 250,
          extraKmCharge: 10,
          helmetIncluded: false,
          fuelPolicy: 'SAME_TO_SAME',
        });
      }
    }

    setSubmitting(true);
    try {
      await api.createFacility({
        facilityType,
        name: name.trim(),
        description: description.trim() || 'Registered via Play&Park Owner Mobile App',
        address: address.trim(),
        district,
        landmark: landmark.trim(),
        is24Hours: true,
        parkingAreas:
          facilityType === 'PARKING'
            ? [{ vehicleTypeId: 2, totalCapacity: Number(carCap) || 30, pricePerHour: Number(carHourly) || 30 }]
            : undefined,
        sportsResourceName: facilityType === 'SPORTS' ? `${name.trim()} Main Turf` : undefined,
        sportsPricePerHour: facilityType === 'SPORTS' ? Number(turfHourly) || 1200 : undefined,
        rentalCategory: facilityType === 'RENTAL' ? rentalCategory : undefined,
        rentalPlans: facilityType === 'RENTAL' ? rentalPlans : undefined,
        contactPhone: facilityType === 'RENTAL' ? contactPhone : undefined,
        upiVpa: facilityType === 'RENTAL' ? upiVpa : undefined,
        offersDriver: facilityType === 'RENTAL' && rentalCategory !== 'TWO_WHEELER' ? offersDriver : false,
        offersDelivery: facilityType === 'RENTAL' ? offersDelivery : false,
        deliveryFeeFlat: facilityType === 'RENTAL' && offersDelivery ? 150 : 0,
      });

      await refreshFacilities();
      setName('');
      setAddress('');
      setDescription('');
      Alert.alert('Submitted!', 'Your facility has been saved and submitted for Admin approval.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to register facility.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}>
        <Text style={styles.heading}>Register New Facility</Text>
        <Text style={styles.sub}>Add your Parking lot, Sports Turf, or 2W/4W Rental Fleet</Text>

        {/* Main Category */}
        <View style={styles.row}>
          {(['RENTAL', 'PARKING', 'SPORTS'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.tabBtn, facilityType === t && styles.tabBtnActive]}
              onPress={() => setFacilityType(t)}
            >
              <Text style={styles.tabText}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Rental 2W / 4W Switcher */}
        {facilityType === 'RENTAL' && (
          <View style={styles.box}>
            <Text style={styles.label}>Rental Vehicle Category</Text>
            <View style={styles.row}>
              {(['TWO_WHEELER', 'FOUR_WHEELER', 'BOTH'] as const).map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[styles.tabBtn, rentalCategory === c && styles.tabBtnSky]}
                  onPress={() => setRentalCategory(c)}
                >
                  <Text style={styles.tabText}>
                    {c === 'TWO_WHEELER' ? '2-Wheelers' : c === 'FOUR_WHEELER' ? '4-Wheelers' : 'Both'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        <TextInput
          style={styles.input}
          placeholder="Facility / Rental Shop Name *"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={styles.input}
          placeholder="Address *"
          placeholderTextColor={colors.textMuted}
          value={address}
          onChangeText={setAddress}
        />
        <TextInput
          style={styles.input}
          placeholder="District (e.g. Ernakulam, Thrissur, Idukki)"
          placeholderTextColor={colors.textMuted}
          value={district}
          onChangeText={setDistrict}
        />
        <TextInput
          style={styles.input}
          placeholder="Nearby Landmark"
          placeholderTextColor={colors.textMuted}
          value={landmark}
          onChangeText={setLandmark}
        />
        <TextInput
          style={[styles.input, { height: 70, textAlignVertical: 'top' }]}
          multiline
          placeholder="Description & Amenities..."
          placeholderTextColor={colors.textMuted}
          value={description}
          onChangeText={setDescription}
        />

        {facilityType === 'RENTAL' && (rentalCategory === 'TWO_WHEELER' || rentalCategory === 'BOTH') && (
          <View style={styles.box}>
            <Text style={styles.label}>2-Wheeler Rates (₹)</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Daily Rent ₹"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                value={twoWheelerRate}
                onChangeText={setTwoWheelerRate}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Deposit ₹"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                value={twoWheelerDeposit}
                onChangeText={setTwoWheelerDeposit}
              />
            </View>
          </View>
        )}

        {facilityType === 'RENTAL' && (rentalCategory === 'FOUR_WHEELER' || rentalCategory === 'BOTH') && (
          <View style={styles.box}>
            <Text style={styles.label}>4-Wheeler Rates & Options (₹)</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Daily Rent ₹"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                value={fourWheelerRate}
                onChangeText={setFourWheelerRate}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Deposit ₹"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                value={fourWheelerDeposit}
                onChangeText={setFourWheelerDeposit}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.sub}>Chauffeur / Driver Available</Text>
              <Switch value={offersDriver} onValueChange={setOffersDriver} thumbColor={colors.emerald} />
            </View>
          </View>
        )}

        {facilityType === 'RENTAL' && (
          <View style={styles.box}>
            <Text style={styles.label}>Shop Contact & UPI</Text>
            <TextInput
              style={styles.input}
              placeholder="WhatsApp / Contact Phone"
              placeholderTextColor={colors.textMuted}
              value={contactPhone}
              onChangeText={setContactPhone}
            />
            <TextInput
              style={styles.input}
              placeholder="UPI VPA (e.g. shop@okaxis)"
              placeholderTextColor={colors.textMuted}
              value={upiVpa}
              onChangeText={setUpiVpa}
            />
            <View style={styles.switchRow}>
              <Text style={styles.sub}>Offers Doorstep Delivery (₹150)</Text>
              <Switch value={offersDelivery} onValueChange={setOffersDelivery} thumbColor={colors.skyLight} />
            </View>
          </View>
        )}

        {facilityType === 'PARKING' && (
          <View style={styles.row}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Car Capacity"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              value={carCap}
              onChangeText={setCarCap}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Hourly Rate ₹"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              value={carHourly}
              onChangeText={setCarHourly}
            />
          </View>
        )}

        {facilityType === 'SPORTS' && (
          <TextInput
            style={styles.input}
            placeholder="Turf Hourly Rate (₹)"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            value={turfHourly}
            onChangeText={setTurfHourly}
          />
        )}

        <TouchableOpacity style={styles.submitBtn} disabled={submitting} onPress={handleSubmit}>
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.submitText}>SUBMIT FACILITY FOR ADMIN APPROVAL</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  heading: { color: colors.white, fontSize: 20, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 12 },
  row: { flexDirection: 'row', gap: 8 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: radii.sm, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  tabBtnActive: { backgroundColor: colors.amberBg, borderColor: colors.amber },
  tabBtnSky: { backgroundColor: colors.skyBg, borderColor: colors.skyLight },
  tabText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  box: { backgroundColor: colors.card, borderRadius: radii.md, padding: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  label: { color: colors.skyLight, fontWeight: '800', fontSize: 12 },
  input: { backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 11, color: colors.white, fontSize: 14 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  submitBtn: { backgroundColor: colors.sky, padding: 15, borderRadius: radii.md, alignItems: 'center', marginTop: 6 },
  submitText: { color: colors.white, fontWeight: '900', fontSize: 13 },
});

