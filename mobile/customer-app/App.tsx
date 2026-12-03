import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@localbooking/shared';
import { AuthProvider } from './src/context/AuthContext';
import { HomeSearchScreen } from './src/screens/HomeSearchScreen';
import { FacilityDetailsScreen } from './src/screens/FacilityDetailsScreen';
import { RentalBookingScreen } from './src/screens/RentalBookingScreen';
import { MyTicketsScreen } from './src/screens/MyTicketsScreen';
import { ProfileAuthScreen } from './src/screens/ProfileAuthScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function ExploreStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '800' },
      }}
    >
      <Stack.Screen name="HomeSearch" component={HomeSearchScreen} options={{ headerShown: false }} />
      <Stack.Screen name="FacilityDetails" component={FacilityDetailsScreen} options={{ title: 'Book Facility' }} />
      <Stack.Screen name="RentalBooking" component={RentalBookingScreen} options={{ title: 'Rent a Vehicle' }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer
          theme={{
            ...DarkTheme,
            colors: { ...DarkTheme.colors, background: colors.bg, card: colors.card },
          }}
        >
          <StatusBar style="light" />
          <Tab.Navigator
            screenOptions={({ route }) => ({
              headerShown: false,
              tabBarStyle: {
                backgroundColor: colors.card,
                borderTopColor: colors.border,
                height: 62,
                paddingBottom: 8,
              },
              tabBarActiveTintColor: colors.emerald,
              tabBarInactiveTintColor: colors.textMuted,
              tabBarIcon: ({ color, size }) => {
                const icon =
                  route.name === 'Explore'
                    ? 'compass'
                    : route.name === 'MyTickets'
                    ? 'qr-code'
                    : 'person';
                return <Ionicons name={icon as any} size={size} color={color} />;
              },
            })}
          >
            <Tab.Screen name="Explore" component={ExploreStack} />
            <Tab.Screen name="MyTickets" component={MyTicketsScreen} options={{ title: 'My Tickets' }} />
            <Tab.Screen name="Account" component={ProfileAuthScreen} />
          </Tab.Navigator>
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

