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
import { useAuth } from '../context/AuthContext';

export const ProfileAuthScreen: React.FC = () => {
  const { user, isAuthenticated, login, logout } = useAuth();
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
        await login(res.user, res.token);
      } else {
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          password,
          userType: 'CUSTOMER',
        });
        if (!res.success || !res.user || !res.token) {
          Alert.alert('Registration Failed', res.message || 'Could not create account.');
          return;
        }
        await login(res.user, res.token);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  if (isAuthenticated && user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.profileCard}>
          <Ionicons name="person-circle" size={64} color={colors.emerald} />
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.meta}>{user.email}</Text>
          <Text style={styles.meta}>{user.mobile}</Text>
          <View style={styles.rolePill}>
            <Text style={styles.roleText}>{user.userType} ACCOUNT</Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.heading}>{isLogin ? 'Customer Sign In' : 'Create Customer Account'}</Text>
        <Text style={styles.meta}>Book parking, sports turfs, and 2W/4W rentals across Kerala</Text>

        {!isLogin && (
          <TextInput
            style={styles.input}
            placeholder="Full Name"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />
        )}

        {isLogin ? (
          <TextInput
            style={styles.input}
            placeholder="Email or Mobile (+91...)"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            value={emailOrMobile}
            onChangeText={setEmailOrMobile}
          />
        ) : (
          <>
            <TextInput
              style={styles.input}
              placeholder="Email Address"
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

        <TouchableOpacity style={styles.submitBtn} disabled={busy} onPress={handleSubmit}>
          {busy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.submitText}>{isLogin ? 'SIGN IN' : 'REGISTER ACCOUNT'}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={{ marginTop: 12, alignItems: 'center' }}>
          <Text style={{ color: colors.emeraldLight, fontWeight: '700', fontSize: 13 }}>
            {isLogin ? "Don't have an account? Register" : 'Already registered? Sign In'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 },
  card: { backgroundColor: colors.card, borderRadius: radii.xl, padding: 22, borderWidth: 1, borderColor: colors.border, gap: 12 },
  profileCard: { backgroundColor: colors.card, borderRadius: radii.xl, padding: 26, borderWidth: 1, borderColor: colors.border, alignItems: 'center', gap: 8 },
  heading: { color: colors.white, fontSize: 20, fontWeight: '800' },
  name: { color: colors.white, fontSize: 20, fontWeight: '800', marginTop: 4 },
  meta: { color: colors.textMuted, fontSize: 13 },
  rolePill: { backgroundColor: colors.emeraldBg, paddingHorizontal: 12, paddingVertical: 5, borderRadius: radii.pill, marginTop: 6 },
  roleText: { color: colors.emeraldLight, fontWeight: '800', fontSize: 11 },
  input: { backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12, color: colors.white, fontSize: 14 },
  submitBtn: { backgroundColor: colors.emerald, padding: 14, borderRadius: radii.md, alignItems: 'center', marginTop: 6 },
  submitText: { color: colors.white, fontWeight: '900', fontSize: 14 },
  logoutBtn: { marginTop: 16, backgroundColor: colors.dangerBg, borderWidth: 1, borderColor: colors.danger, paddingHorizontal: 24, paddingVertical: 10, borderRadius: radii.md },
  logoutText: { color: colors.dangerLight, fontWeight: '800', fontSize: 13 },
});

