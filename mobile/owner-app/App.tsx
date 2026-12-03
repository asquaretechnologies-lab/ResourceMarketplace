import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@localbooking/shared';
import { OwnerAuthProvider, useOwnerAuth } from './src/context/AuthContext';
import { OwnerLoginScreen } from './src/screens/OwnerLoginScreen';
import { TodayBoardScreen } from './src/screens/TodayBoardScreen';
import { FleetScreen } from './src/screens/FleetScreen';
import { QrScannerScreen } from './src/screens/QrScannerScreen';
import { RegisterFacilityScreen } from './src/screens/RegisterFacilityScreen';

const Tab = createBottomTabNavigator();

function RootNavigator() {
  const { hydrated, isAuthenticated } = useOwnerAuth();

  if (!hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.amber} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <OwnerLoginScreen />;
  }

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: colors.amber,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIcon: ({ color, size }) => {
          const icon =
            route.name === 'TodayBoard'
              ? 'grid'
              : route.name === 'Fleet'
              ? 'bicycle'
              : route.name === 'Scanner'
              ? 'qr-code'
              : 'add-circle';
          return <Ionicons name={icon as any} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="TodayBoard" component={TodayBoardScreen} options={{ title: 'Today' }} />
      <Tab.Screen name="Fleet" component={FleetScreen} options={{ title: 'Fleet' }} />
      <Tab.Screen name="Scanner" component={QrScannerScreen} options={{ title: 'QR Scan' }} />
      <Tab.Screen name="AddFacility" component={RegisterFacilityScreen} options={{ title: 'Add Facility' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <OwnerAuthProvider>
        <NavigationContainer
          theme={{
            ...DarkTheme,
            colors: { ...DarkTheme.colors, background: colors.bg, card: colors.card },
          }}
        >
          <StatusBar style="light" />
          <RootNavigator />
        </NavigationContainer>
      </OwnerAuthProvider>
    </SafeAreaProvider>
  );
}

