import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@localbooking/shared';
import { api } from '../services/apiClient';
import { useOwnerAuth } from '../context/AuthContext';

export const OwnerLoginScreen: React.FC = () => {
  const { login } = useOwnerAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [emailOrMobile, setEmailOrMobile] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setBusy(true);
    try {
      if (isLogin) {
        const res = await api.login(emailOrMobile.trim(), password);
        if (!res.success || !res.user || !res.token) {
          Alert.alert('Login Failed', res.message || 'Invalid credentials.');
          return;
        }
        if (res.user.userType === 'CUSTOMER') {
          Alert.alert(
            'Owner Account Required',
            'This is a Customer account. Please use the Play&Park Customer app or sign in with an Owner account.'
          );
          return;
        }
        await login(res.user, res.token);
      } else {
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          password,
          userType: 'OWNER',
        });
        if (!res.success || !res.user || !res.token) {
          Alert.alert('Registration Failed', res.message || 'Unable to register owner account.');
          return;
        }
        await login(res.user, res.token);
      }
    } catch (err: any) {
      Alert.alert('Authentication Error', err?.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconBox}>
          <Ionicons name="business" size={28} color={colors.amberLight} />
        </View>
        <Text style={styles.brand}>PLAY&PARK OWNER</Text>
        <Text style={styles.sub}>
          {isLogin
            ? 'Manage your 2W/4W fleet, QR check-ins & walk-ins'
            : 'Register as a verified Kerala Facility Partner'}
        </Text>

        {!isLogin && (
          <TextInput
            style={styles.input}
            placeholder="Owner / Business Name"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />
        )}

        {isLogin ? (
          <TextInput
            style={styles.input}
            placeholder="Owner Email or Mobile"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            value={emailOrMobile}
            onChangeText={setEmailOrMobile}
          />
        ) : (
          <>
            <TextInput
              style={styles.input}
              placeholder="Business Email"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              placeholder="Mobile Number (+91...)"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              value={mobile}
              onChangeText={setMobile}
            />
          </>
        )}

        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity style={styles.btn} disabled={busy} onPress={handleSubmit}>
          {busy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.btnText}>{isLogin ? 'SIGN IN TO OWNER CONSOLE' : 'CREATE OWNER ACCOUNT'}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={{ marginTop: 10, alignItems: 'center' }}>
          <Text style={{ color: colors.amberLight, fontWeight: '700', fontSize: 13 }}>
            {isLogin ? 'New facility owner? Register here' : 'Already registered? Sign In'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    gap: 12,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    backgroundColor: colors.amberBg,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  brand: { color: colors.white, fontSize: 20, fontWeight: '900', textAlign: 'center', letterSpacing: 0.8 },
  sub: { color: colors.textMuted, fontSize: 12, textAlign: 'center', marginBottom: 4 },
  input: {
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 12,
    color: colors.white,
    fontSize: 14,
  },
  btn: { backgroundColor: colors.amber, padding: 14, borderRadius: radii.md, alignItems: 'center', marginTop: 4 },
  btnText: { color: colors.white, fontWeight: '900', fontSize: 13 },
});

