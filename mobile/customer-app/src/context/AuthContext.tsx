import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '@localbooking/shared';
import { TOKEN_KEY, USER_KEY, setUnauthorizedListener } from '../services/apiClient';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  hydrated: boolean;
  isAuthenticated: boolean;
  login: (user: User, token: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  hydrated: false,
  isAuthenticated: false,
  login: async () => {},
  logout: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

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
    });
    return () => setUnauthorizedListener(null);
  }, []);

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
    await AsyncStorage.multiRemove([USER_KEY, TOKEN_KEY]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        hydrated,
        isAuthenticated: !!user && !!token,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

