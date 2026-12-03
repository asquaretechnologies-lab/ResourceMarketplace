import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { RentalPlan, Vehicle, VehicleModel, colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';
import { useOwnerAuth } from '../context/AuthContext';

export const FleetScreen: React.FC = () => {
  const { activeFacility } = useOwnerAuth();
  const [fleet, setFleet] = useState<Vehicle[]>([]);
  const [models, setModels] = useState<VehicleModel[]>([]);
  const [plans, setPlans] = useState<RentalPlan[]>([]);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [category, setCategory] = useState<'2W' | '4W'>('2W');
  const [modelId, setModelId] = useState<number>(1);
  const [regNo, setRegNo] = useState('');
  const [color, setColor] = useState('Stealth Black');
  const [odo, setOdo] = useState('5000');
  const [dailyRate, setDailyRate] = useState('650');
  const [deposit, setDeposit] = useState('1000');
  const [saving, setSaving] = useState(false);

  const loadFleet = async () => {
    if (!activeFacility || activeFacility.facilityType !== 'RENTAL') {
      setFleet([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [v, m, p] = await Promise.all([
        api.getOwnerVehicles(activeFacility.facilityId),
        api.getVehicleModels(),
        api.getRentalPlans(activeFacility.facilityId),
      ]);
      setFleet(v);
      setModels(m);
      setPlans(p);
      if (m.length > 0) setModelId(m[0].vehicleModelId);
    } catch (err: any) {
      Alert.alert('Fleet Error', err?.message || 'Unable to load fleet.');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadFleet();
    }, [activeFacility?.facilityId])
  );

  const filteredModels = models.filter((m) =>
    category === '2W'
      ? m.category === 'SCOOTER' || m.category === 'BIKE'
      : m.category !== 'SCOOTER' && m.category !== 'BIKE'
  );

  const handleCategorySwitch = (cat: '2W' | '4W') => {
    setCategory(cat);
    const nextModels = models.filter((m) =>
      cat === '2W'
        ? m.category === 'SCOOTER' || m.category === 'BIKE'
        : m.category !== 'SCOOTER' && m.category !== 'BIKE'
    );
    if (nextModels.length > 0) setModelId(nextModels[0].vehicleModelId);
    setDailyRate(cat === '2W' ? '650' : '2400');
    setDeposit(cat === '2W' ? '1000' : '4000');
  };

  const handleAddVehicle = async () => {
    if (!activeFacility || !regNo.trim()) {
      Alert.alert('Required', 'Please enter a valid Registration Number.');
      return;
    }
    setSaving(true);
    try {
      let planId = plans[0]?.rentalPlanId;
      if (!planId) {
        const createdPlan = await api.createRentalPlan({
          facilityId: activeFacility.facilityId,
          name: category === '2W' ? '2-Wheeler Daily Plan' : '4-Wheeler Daily Plan',
          pricePerDay: Number(dailyRate) || 650,
          pricePerHour: category === '2W' ? 70 : 220,
          minHours: 4,
          freeKmPerDay: category === '2W' ? 150 : 250,
          extraKmCharge: category === '2W' ? 3 : 10,
          lateFeePerHour: 100,
          graceMinutes: 30,
          securityDepositAmount: Number(deposit) || 1000,
          helmetIncluded: category === '2W',
          fuelPolicy: 0,
        });
        planId = createdPlan.rentalPlanId;
        setPlans((prev) => [...prev, createdPlan]);
      }

      const created = await api.createVehicle({
        facilityId: activeFacility.facilityId,
        vehicleModelId: modelId,
        rentalPlanId: planId,
        registrationNumber: regNo.trim().toUpperCase(),
        color: color.trim() || 'Black',
        year: 2024,
        odometerKm: Number(odo) || 0,
        fuelLevelPercent: 100,
        isListedOnline: true,
      });

      setFleet((prev) => [created, ...prev]);
      setAddOpen(false);
      setRegNo('');
      Alert.alert('Vehicle Added', `${created.registrationNumber} saved to fleet.`);
    } catch (err: any) {
      Alert.alert('Failed', err?.message || 'Unable to add vehicle.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>2W & 4W Fleet</Text>
          <Text style={styles.sub}>{activeFacility?.name || 'Select a rental facility'}</Text>
        </View>
        {activeFacility?.facilityType === 'RENTAL' && (
          <TouchableOpacity style={styles.addBtn} onPress={() => setAddOpen(true)}>
            <Ionicons name="add" size={16} color={colors.white} />
            <Text style={styles.addBtnText}>Add Vehicle</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.skyLight} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={fleet}
          keyExtractor={(item) => item.vehicleId}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          ListEmptyComponent={
            <Text style={[styles.sub, { textAlign: 'center', marginTop: 40 }]}>
              {activeFacility?.facilityType === 'RENTAL'
                ? 'No vehicles in fleet yet. Tap + Add Vehicle.'
                : 'Select a RENTAL facility on Today Board to manage vehicles.'}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.between}>
                <Text style={styles.title}>
                  {item.make} {item.model}
                </Text>
                <Text style={styles.status}>{item.status}</Text>
              </View>
              <Text style={styles.reg}>{item.registrationNumber}</Text>
              <Text style={styles.sub}>
                ₹{item.pricePerDay}/day • Deposit ₹{item.securityDepositAmount} • {item.odometerKm} km
              </Text>
            </View>
          )}
        />
      )}

      {/* Add 2W/4W Vehicle Modal */}
      <Modal visible={addOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>Add Vehicle to Fleet</Text>
            <View style={styles.rowBtns}>
              <TouchableOpacity
                style={[styles.toggleBtn, category === '2W' && styles.toggleBtnActive]}
                onPress={() => handleCategorySwitch('2W')}
              >
                <Text style={styles.toggleText}>2-Wheeler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, category === '4W' && styles.toggleBtnActive4W]}
                onPress={() => handleCategorySwitch('4W')}
              >
                <Text style={styles.toggleText}>4-Wheeler</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sub}>Choose Model:</Text>
            <View style={{ gap: 6 }}>
              {filteredModels.map((m) => (
                <TouchableOpacity
                  key={m.vehicleModelId}
                  style={[styles.modelChip, modelId === m.vehicleModelId && styles.modelChipActive]}
                  onPress={() => setModelId(m.vehicleModelId)}
                >
                  <Text style={{ color: colors.white, fontSize: 13, fontWeight: '700' }}>
                    {m.make} {m.model} ({m.transmission})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.input}
              placeholder="Registration No (e.g. KL 07 CB 9988) *"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              value={regNo}
              onChangeText={setRegNo}
            />
            <TextInput
              style={styles.input}
              placeholder="Color"
              placeholderTextColor={colors.textMuted}
              value={color}
              onChangeText={setColor}
            />
            <View style={styles.rowBtns}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Odometer km"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                value={odo}
                onChangeText={setOdo}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Daily ₹"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                value={dailyRate}
                onChangeText={setDailyRate}
              />
            </View>

            <View style={styles.rowBtns}>
              <TouchableOpacity
                style={[styles.toggleBtn, { backgroundColor: colors.input }]}
                onPress={() => setAddOpen(false)}
              >
                <Text style={styles.toggleText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, { backgroundColor: colors.sky }]}
                disabled={saving}
                onPress={handleAddVehicle}
              >
                <Text style={styles.toggleText}>{saving ? 'Saving...' : 'Save Vehicle'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  heading: { color: colors.white, fontSize: 20, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 12 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.sky, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.md },
  addBtnText: { color: colors.white, fontWeight: '800', fontSize: 12 },
  card: { backgroundColor: colors.card, borderRadius: radii.md, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.white, fontSize: 15, fontWeight: '800' },
  status: { color: colors.emeraldLight, fontSize: 11, fontWeight: '800' },
  reg: { color: colors.skyLight, fontSize: 13, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.82)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: colors.card, borderRadius: radii.lg, padding: 18, borderWidth: 1, borderColor: colors.border, gap: 10 },
  rowBtns: { flexDirection: 'row', gap: 8 },
  toggleBtn: { flex: 1, paddingVertical: 10, borderRadius: radii.sm, alignItems: 'center', backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  toggleBtnActive: { backgroundColor: colors.skyBg, borderColor: colors.skyLight },
  toggleBtnActive4W: { backgroundColor: colors.emeraldBg, borderColor: colors.emerald },
  toggleText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  modelChip: { padding: 9, borderRadius: radii.sm, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  modelChipActive: { borderColor: colors.skyLight, backgroundColor: colors.skyBg },
  input: { backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 11, color: colors.white, fontSize: 14 },
});

