import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Facility, User } from '@localbooking/shared';
import { TOKEN_KEY, USER_KEY, api, setUnauthorizedListener } from '../services/apiClient';

interface OwnerAuthContextValue {
  user: User | null;
  token: string | null;
  hydrated: boolean;
  isAuthenticated: boolean;
  facilities: Facility[];
  activeFacility: Facility | null;
  setActiveFacilityId: (id: string) => void;
  refreshFacilities: () => Promise<void>;
  login: (user: User, token: string) => Promise<void>;
  logout: () => Promise<void>;
}

const OwnerAuthContext = createContext<OwnerAuthContextValue>({
  user: null,
  token: null,
  hydrated: false,
  isAuthenticated: false,
  facilities: [],
  activeFacility: null,
  setActiveFacilityId: () => {},
  refreshFacilities: async () => {},
  login: async () => {},
  logout: async () => {},
});

export const OwnerAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [activeFacilityId, setActiveFacilityId] = useState<string>('');

  const refreshFacilities = async () => {
    try {
      const list = await api.getOwnerFacilities();
      setFacilities(list);
      if (list.length > 0) {
        setActiveFacilityId((prev) => (list.some((f) => f.facilityId === prev) ? prev : list[0].facilityId));
      }
    } catch {
      // ignore if not signed in
    }
  };

  useEffect(() => {
    const restore = async () => {
      try {
        const [[, savedUser], [, savedToken]] = await AsyncStorage.multiGet([USER_KEY, TOKEN_KEY]);
        if (savedUser && savedToken) {
          setUser(JSON.parse(savedUser));
          setToken(savedToken);
        }
      } catch {
        await AsyncStorage.multiRemove([USER_KEY, TOKEN_KEY]);
      } finally {
        setHydrated(true);
      }
    };
    restore();
    setUnauthorizedListener(() => {
      setUser(null);
      setToken(null);
      setFacilities([]);
    });
    return () => setUnauthorizedListener(null);
  }, []);

  useEffect(() => {
    if (user && token) {
      refreshFacilities();
    }
  }, [user, token]);

  const login = async (userData: User, jwtToken: string) => {
    setUser(userData);
    setToken(jwtToken);
    await AsyncStorage.multiSet([
      [USER_KEY, JSON.stringify(userData)],
      [TOKEN_KEY, jwtToken],
    ]);
  };

  const logout = async () => {
    setUser(null);
    setToken(null);
    setFacilities([]);
    setActiveFacilityId('');
    await AsyncStorage.multiRemove([USER_KEY, TOKEN_KEY]);
  };

  const activeFacility =
    facilities.find((f) => f.facilityId === activeFacilityId) || facilities[0] || null;

  return (
    <OwnerAuthContext.Provider
      value={{
        user,
        token,
        hydrated,
        isAuthenticated: !!user && !!token,
        facilities,
        activeFacility,
        setActiveFacilityId,
        refreshFacilities,
        login,
        logout,
      }}
    >
      {children}
    </OwnerAuthContext.Provider>
  );
};

export const useOwnerAuth = () => useContext(OwnerAuthContext);

