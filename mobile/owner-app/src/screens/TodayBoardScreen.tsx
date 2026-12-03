import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  StyleSheet,
  Alert,
  Linking,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { RentalBoardItem, TodayBoard, Vehicle, colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';
import { useOwnerAuth } from '../context/AuthContext';

export const TodayBoardScreen: React.FC = () => {
  const { user, facilities, activeFacility, setActiveFacilityId, refreshFacilities, logout } = useOwnerAuth();
  const [board, setBoard] = useState<TodayBoard | null>(null);
  const [fleet, setFleet] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Quick Walk-In Modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [walkVehicleId, setWalkVehicleId] = useState('');
  const [walkDays, setWalkDays] = useState('1');
  const [walkBusy, setWalkBusy] = useState(false);

  const loadBoard = async (isRefresh = false) => {
    if (!activeFacility) {
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      if (activeFacility.facilityType === 'RENTAL') {
        const [b, v] = await Promise.all([
          api.getTodayBoard(activeFacility.facilityId),
          api.getOwnerVehicles(activeFacility.facilityId),
        ]);
        setBoard(b);
        setFleet(v);
        const avail = v.find((x) => x.status === 'AVAILABLE');
        if (avail) setWalkVehicleId(avail.vehicleId);
      } else {
        setBoard(null);
        setFleet([]);
      }
    } catch (err: any) {
      Alert.alert('Board Error', err?.message || 'Unable to load Today Board.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadBoard();
    }, [activeFacility?.facilityId])
  );

  const handlePickup = async (item: RentalBoardItem) => {
    try {
      await api.processPickupHandover(item.bookingId, {
        odometerKm: 12000,
        fuelLevelPercent: 100,
        helmetsGiven: item.category === 'BIKE' || item.category === 'SCOOTER' ? 2 : 0,
        damageNotes: 'Handed over via Owner Mobile App',
      });
      Alert.alert('Trip Started', `${item.registrationNumber} handed over to ${item.customerName}.`);
      loadBoard();
    } catch (err: any) {
      Alert.alert('Handover Failed', err?.message || 'Error processing pickup.');
    }
  };

  const handleReturnAndSettle = async (item: RentalBoardItem) => {
    try {
      const est = await api.processReturnInspection(item.bookingId, {
        odometerKm: 12120,
        fuelLevelPercent: 95,
        damageNotes: 'Returned cleanly via Owner Mobile App',
      });
      await api.settleRental(item.bookingId, {
        extraKmCharge: est.extraKmCharge,
        lateFeeCharge: est.lateFee,
        fuelCharge: est.fuelPenaltyCharge,
        damageCharge: est.damageCharge,
        otherCharges: 0,
        depositDeducted: Math.min(est.depositHeld, est.totalExtraCharges),
        depositRefunded: Math.max(0, est.depositHeld - est.totalExtraCharges),
        refundMethod: 'UPI',
      });
      Alert.alert(
        'Trip Settled',
        `Refunded ₹${Math.max(0, est.depositHeld - est.totalExtraCharges)} deposit. Vehicle is AVAILABLE.`
      );
      loadBoard();
    } catch (err: any) {
      Alert.alert('Return Failed', err?.message || 'Error processing return.');
    }
  };

  const handleWalkInSubmit = async () => {
    if (!activeFacility || !custName.trim() || !custPhone.trim() || !walkVehicleId) {
      Alert.alert('Missing Info', 'Enter customer name, phone, and select a vehicle.');
      return;
    }
    setWalkBusy(true);
    try {
      const start = new Date();
      const daysNum = Math.max(1, parseInt(walkDays, 10) || 1);
      const end = new Date(start.getTime() + daysNum * 86400000);
      const veh = fleet.find((v) => v.vehicleId === walkVehicleId);
      await api.createWalkInBooking({
        facilityId: activeFacility.facilityId,
        vehicleId: walkVehicleId,
        customerName: custName.trim(),
        customerPhone: custPhone.trim(),
        startDateTime: start.toISOString(),
        endDateTime: end.toISOString(),
        withDriver: false,
        pickupMode: 0,
        dropMode: 0,
        helmetsGiven: 2,
        securityDepositAmount: veh?.securityDepositAmount || 1000,
        depositPaymentMethod: 'UPI',
        rentPaymentMethod: 'UPI',
        notes: `Mobile walk-in (${daysNum}d)`,
      });
      setWalkInOpen(false);
      setCustName('');
      setCustPhone('');
      Alert.alert('Walk-In Registered', 'Booking created and added to Pickups Due.');
      loadBoard();
    } catch (err: any) {
      Alert.alert('Walk-In Failed', err?.message || 'Could not register walk-in.');
    } finally {
      setWalkBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.heading}>Owner Console</Text>
          <Text style={styles.sub}>{user?.name}</Text>
        </View>
        <TouchableOpacity style={styles.logoutPill} onPress={logout}>
          <Ionicons name="log-out-outline" size={16} color={colors.dangerLight} />
          <Text style={{ color: colors.dangerLight, fontSize: 12, fontWeight: '700' }}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Facility Switcher */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 48 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}
      >
        {facilities.map((f) => {
          const sel = f.facilityId === activeFacility?.facilityId;
          return (
            <TouchableOpacity
              key={f.facilityId}
              style={[styles.facChip, sel && styles.facChipActive]}
              onPress={() => setActiveFacilityId(f.facilityId)}
            >
              <Text style={[styles.facChipText, sel && { color: colors.white }]}>
                {f.name} ({f.facilityType})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 36 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              refreshFacilities();
              loadBoard(true);
            }}
            tintColor={colors.amber}
          />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.amber} style={{ marginTop: 40 }} />
        ) : !activeFacility ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>No Facilities Registered Yet</Text>
            <Text style={styles.sub}>Use the Add Facility tab to register your Parking, Turf, or 2W/4W Rental hub.</Text>
          </View>
        ) : activeFacility.facilityType !== 'RENTAL' ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{activeFacility.name}</Text>
            <Text style={styles.sub}>
              Status: {activeFacility.status} • {activeFacility.district}
            </Text>
            <Text style={[styles.sub, { marginTop: 8, color: colors.emeraldLight }]}>
              Switch to the QR Scanner tab to scan incoming customer parking/turf passes!
            </Text>
          </View>
        ) : (
          <>
            {/* KPI Summary Row */}
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{board?.totalFleetCount ?? 0}</Text>
                <Text style={styles.kpiLbl}>Fleet</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={[styles.kpiVal, { color: colors.emeraldLight }]}>{board?.availableCount ?? 0}</Text>
                <Text style={styles.kpiLbl}>Available</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={[styles.kpiVal, { color: colors.skyLight }]}>{board?.onRentCount ?? 0}</Text>
                <Text style={styles.kpiLbl}>On Rent</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.walkInBtn} onPress={() => setWalkInOpen(true)}>
              <Ionicons name="add-circle" size={18} color={colors.white} />
              <Text style={styles.walkInText}>QUICK WALK-IN RENTAL</Text>
            </TouchableOpacity>

            {/* Pickups Due */}
            <Text style={styles.sectionTitle}>Pickups Due ({board?.pickupsDue.length ?? 0})</Text>
            {board?.pickupsDue.map((item) => (
              <View key={item.bookingId} style={styles.card}>
                <View style={styles.between}>
                  <Text style={styles.cardTitle}>{item.vehicleName}</Text>
                  <Text style={styles.reg}>{item.registrationNumber}</Text>
                </View>
                <Text style={styles.sub}>
                  {item.customerName} • {item.customerPhone}
                </Text>
                <Text style={styles.amberText}>
                  Rent ₹{item.totalAmount} | Deposit ₹{item.depositAmount}
                </Text>
                <TouchableOpacity style={styles.emeraldBtn} onPress={() => handlePickup(item)}>
                  <Text style={styles.btnText}>Handover Key & Start Trip</Text>
                </TouchableOpacity>
              </View>
            ))}

            {/* Active On Rent */}
            <Text style={styles.sectionTitle}>Active On Rent ({board?.activeOnRent.length ?? 0})</Text>
            {board?.activeOnRent.map((item) => (
              <View key={item.bookingId} style={styles.card}>
                <View style={styles.between}>
                  <Text style={styles.cardTitle}>{item.vehicleName}</Text>
                  <Text style={styles.reg}>{item.registrationNumber}</Text>
                </View>
                <Text style={styles.sub}>
                  {item.customerName} • {item.customerPhone}
                </Text>
                <View style={styles.rowBtns}>
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: colors.emeraldBg, borderWidth: 1, borderColor: colors.emerald }]}
                    onPress={() =>
                      Linking.openURL(
                        `https://wa.me/${item.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                          `Hello ${item.customerName}, reminder regarding vehicle ${item.registrationNumber}.`
                        )}`
                      )
                    }
                  >
                    <Text style={{ color: colors.emeraldLight, fontWeight: '800', fontSize: 12 }}>WhatsApp</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: colors.sky }]}
                    onPress={() => handleReturnAndSettle(item)}
                  >
                    <Text style={{ color: colors.white, fontWeight: '800', fontSize: 12 }}>Return & Settle</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* Quick Walk-In Modal */}
      <Modal visible={walkInOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Quick Walk-In Rental</Text>
            <TextInput
              style={styles.input}
              placeholder="Customer Name *"
              placeholderTextColor={colors.textMuted}
              value={custName}
              onChangeText={setCustName}
            />
            <TextInput
              style={styles.input}
              placeholder="Customer Phone (+91...) *"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              value={custPhone}
              onChangeText={setCustPhone}
            />
            <TextInput
              style={styles.input}
              placeholder="Rental Days (e.g. 1)"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              value={walkDays}
              onChangeText={setWalkDays}
            />

            <Text style={styles.sub}>Select Available Vehicle:</Text>
            <ScrollView style={{ maxHeight: 130 }}>
              {fleet
                .filter((v) => v.status === 'AVAILABLE')
                .map((v) => (
                  <TouchableOpacity
                    key={v.vehicleId}
                    style={[styles.vehPick, walkVehicleId === v.vehicleId && styles.vehPickActive]}
                    onPress={() => setWalkVehicleId(v.vehicleId)}
                  >
                    <Text style={{ color: colors.white, fontWeight: '700', fontSize: 13 }}>
                      {v.make} {v.model} ({v.registrationNumber}) — ₹{v.pricePerDay}/d
                    </Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>

            <View style={styles.rowBtns}>
              <TouchableOpacity
                style={[styles.smallBtn, { backgroundColor: colors.input }]}
                onPress={() => setWalkInOpen(false)}
              >
                <Text style={styles.btnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.smallBtn, { backgroundColor: colors.emerald }]}
                disabled={walkBusy}
                onPress={handleWalkInSubmit}
              >
                <Text style={styles.btnText}>{walkBusy ? 'Saving...' : 'Create Walk-In'}</Text>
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
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingBottom: 10 },
  heading: { color: colors.white, fontSize: 20, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 12 },
  logoutPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.dangerBg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.pill },
  facChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radii.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  facChipActive: { backgroundColor: colors.amberBg, borderColor: colors.amber },
  facChipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: { flex: 1, backgroundColor: colors.card, borderRadius: radii.md, padding: 14, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  kpiVal: { color: colors.white, fontSize: 22, fontWeight: '900' },
  kpiLbl: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  walkInBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.emerald, padding: 13, borderRadius: radii.md },
  walkInText: { color: colors.white, fontWeight: '900', fontSize: 13 },
  sectionTitle: { color: colors.white, fontSize: 15, fontWeight: '800', marginTop: 4 },
  card: { backgroundColor: colors.card, borderRadius: radii.md, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 6 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: colors.white, fontSize: 15, fontWeight: '800' },
  reg: { color: colors.skyLight, fontWeight: '800', fontSize: 12 },
  amberText: { color: colors.amberLight, fontSize: 12, fontWeight: '700' },
  emeraldBtn: { backgroundColor: colors.emerald, padding: 10, borderRadius: radii.sm, alignItems: 'center', marginTop: 4 },
  btnText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  rowBtns: { flexDirection: 'row', gap: 8, marginTop: 6 },
  smallBtn: { flex: 1, paddingVertical: 10, borderRadius: radii.sm, alignItems: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.82)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: colors.card, borderRadius: radii.lg, padding: 18, borderWidth: 1, borderColor: colors.border, gap: 10 },
  input: { backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 11, color: colors.white, fontSize: 14 },
  vehPick: { padding: 10, borderRadius: radii.sm, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, marginBottom: 6 },
  vehPickActive: { borderColor: colors.emerald, backgroundColor: colors.emeraldBg },
});

