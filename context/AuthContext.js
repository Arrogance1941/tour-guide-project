import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { setAccessToken, setRefreshToken, setLogoutCallback } from '../apiService';

const AuthContext = createContext(null);

const REFRESH_KEY = 'guideave_refresh_token';

export function AuthProvider({ children }) {
  const [user, setUserState] = useState({ userId: null, username: null });

  const setUser = async (userData) => {
    if (userData && userData.accessToken) {
      setAccessToken(userData.accessToken);
      setRefreshToken(userData.refreshToken);
      if (userData.refreshToken) {
        await SecureStore.setItemAsync(REFRESH_KEY, userData.refreshToken);
      }
      setUserState({ userId: userData.userId, username: userData.username });
    } else {
      // Logout — clear everything
      setAccessToken(null);
      setRefreshToken(null);
      await SecureStore.deleteItemAsync(REFRESH_KEY);
      setUserState({ userId: null, username: null });
    }
  };

  // Give apiService a way to trigger logout when refresh token expires
  useEffect(() => {
    setLogoutCallback(() => setUser(null));
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
