import AsyncStorage from '@react-native-async-storage/async-storage';
import { createApiClient } from '@localbooking/shared';

export const TOKEN_KEY = 'customer_localbooking_token';
export const USER_KEY = 'customer_localbooking_user';

let unauthorizedListener: (() => void) | null = null;

export const setUnauthorizedListener = (cb: (() => void) | null) => {
  unauthorizedListener = cb;
};

const API_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://localbooking-api.onrender.com/api';

export const api = createApiClient({
  baseUrl: API_URL,
  getToken: () => AsyncStorage.getItem(TOKEN_KEY),
  onUnauthorized: async () => {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    unauthorizedListener?.();
  },
});

