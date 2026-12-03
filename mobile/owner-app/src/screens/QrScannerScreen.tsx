import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { CheckInResult, colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';

export const QrScannerScreen: React.FC = () => {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraActive, setCameraActive] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);

  const verifyCode = async (code: string) => {
    if (!code.trim() || busy) return;
    setBusy(true);
    setCameraActive(false);
    setTokenInput(code.trim());
    try {
      const res = await api.processCheckIn(code.trim());
      setResult(res);
    } catch (err: any) {
      setResult({
        success: false,
        message: err?.message || 'Check-in failed.',
        action: 'INVALID',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenCamera = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    setResult(null);
    setCameraActive(true);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.heading}>QR Check-In Scanner</Text>
        <Text style={styles.sub}>Scan customer booking QR passes at entry or exit</Text>
      </View>

      <View style={{ padding: 16, gap: 14, flex: 1 }}>
        {cameraActive ? (
          <View style={styles.cameraWrap}>
            <CameraView
              style={StyleSheet.absoluteFillObject}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                if (data) verifyCode(data);
              }}
            />
            <View style={styles.reticle} />
            <TouchableOpacity style={styles.stopBtn} onPress={() => setCameraActive(false)}>
              <Text style={styles.btnText}>Close Camera</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.scanBtn} onPress={handleOpenCamera}>
            <Ionicons name="camera" size={26} color={colors.white} />
            <Text style={styles.scanBtnText}>OPEN LIVE QR CAMERA</Text>
          </TouchableOpacity>
        )}

        <View style={styles.manualCard}>
          <Text style={styles.label}>Or Enter QR Token / Booking Number</Text>
          <TextInput
            style={styles.input}
            placeholder="QR-PARK-... or BOOK-..."
            placeholderTextColor={colors.textMuted}
            value={tokenInput}
            onChangeText={setTokenInput}
          />
          <TouchableOpacity
            style={styles.verifyBtn}
            disabled={busy}
            onPress={() => verifyCode(tokenInput)}
          >
            {busy ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.btnText}>VERIFY & CHECK-IN / OUT</Text>
            )}
          </TouchableOpacity>
        </View>

        {result && (
          <View
            style={[
              styles.resultCard,
              {
                borderColor: result.success ? colors.emerald : colors.danger,
                backgroundColor: result.success ? colors.emeraldBg : colors.dangerBg,
              },
            ]}
          >
            <Text style={{ color: result.success ? colors.emeraldLight : colors.dangerLight, fontWeight: '800', fontSize: 14 }}>
              {result.message}
            </Text>
            {result.booking && (
              <Text style={styles.sub}>
                {result.booking.bookingNumber} • {result.booking.vehicleNumber || result.booking.resourceName} • {result.action}
              </Text>
            )}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { padding: 16, paddingBottom: 4 },
  heading: { color: colors.white, fontSize: 20, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  cameraWrap: { height: 280, borderRadius: radii.lg, overflow: 'hidden', position: 'relative', justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 14 },
  reticle: { position: 'absolute', top: 45, width: 170, height: 170, borderWidth: 2, borderColor: colors.emerald, borderRadius: radii.md },
  stopBtn: { backgroundColor: 'rgba(239,68,68,0.85)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: radii.pill },
  scanBtn: { backgroundColor: colors.emerald, padding: 20, borderRadius: radii.lg, alignItems: 'center', gap: 8 },
  scanBtnText: { color: colors.white, fontWeight: '900', fontSize: 14 },
  manualCard: { backgroundColor: colors.card, borderRadius: radii.lg, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 10 },
  label: { color: colors.textSecondary, fontWeight: '700', fontSize: 13 },
  input: { backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12, color: colors.white, fontSize: 14 },
  verifyBtn: { backgroundColor: colors.sky, padding: 13, borderRadius: radii.md, alignItems: 'center' },
  btnText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  resultCard: { borderRadius: radii.md, padding: 14, borderWidth: 1, gap: 4 },
});

