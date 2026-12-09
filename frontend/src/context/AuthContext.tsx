import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { api, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../api/client';
import { User } from '../types';

interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  role?: 'STUDENT' | 'INSTRUCTOR';
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateUser: (nextUser: User) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser(): User | null {
  try {
    const raw = sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    sessionStorage.removeItem(USER_STORAGE_KEY);
    return null;
  }
}

function persistSession(token: string, user: User): void {
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

function clearSession(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() =>
    sessionStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [user, setUser] = useState<User | null>(() =>
    sessionStorage.getItem(TOKEN_STORAGE_KEY) ? readStoredUser() : null,
  );
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(sessionStorage.getItem(TOKEN_STORAGE_KEY) && !readStoredUser()),
  );

  const refreshProfile = useCallback(async () => {
    const storedToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      clearSession();
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get<User>('/auth/profile');
      persistSession(storedToken, data);
      setUser(data);
      setToken(storedToken);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        clearSession();
        setUser(null);
        setToken(null);
      } else {
        // Keep per-tab session intact on 403 or transient errors when cached user exists
        const cachedUser = readStoredUser();
        if (cachedUser) {
          setUser(cachedUser);
          setToken(storedToken);
        } else {
          clearSession();
          setUser(null);
          setToken(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const login = async (email: string, password: string): Promise<User> => {
    const { data } = await api.post<{ access_token: string; user: User }>(
      '/auth/login',
      { email, password },
    );
    persistSession(data.access_token, data.user);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: RegisterPayload): Promise<User> => {
    const { data } = await api.post<{ access_token: string; user: User }>(
      '/auth/register',
      payload,
    );
    persistSession(data.access_token, data.user);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    clearSession();
    setToken(null);
    setUser(null);
  };

  const updateUser = useCallback((nextUser: User) => {
    const activeToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (activeToken) {
      persistSession(activeToken, nextUser);
    }
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        refreshProfile,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
