import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api.js';

const TOKEN_KEY = 'auth_token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null; // Storage can be blocked (private mode / strict settings).
    }
  });
  const [loading, setLoading] = useState(Boolean(token));

  const persistToken = useCallback((nextToken) => {
    setToken(nextToken);
    try {
      if (nextToken) localStorage.setItem(TOKEN_KEY, nextToken);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore storage failures */
    }
  }, []);

  // Validate a stored token on load so a stale session logs out cleanly.
  useEffect(() => {
    let cancelled = false;

    if (!token) {
      setLoading(false);
      setUser(null);
      return () => {
        cancelled = true;
      };
    }

    (async () => {
      try {
        const data = await api.me(token);
        if (!cancelled) setUser(data.user);
      } catch (error) {
        if (!cancelled && error instanceof ApiError && error.status === 401) {
          persistToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, persistToken]);

  const login = useCallback(
    async (credentials) => {
      const data = await api.login(credentials);
      persistToken(data.token);
      setUser(data.user);
      return data.user;
    },
    [persistToken]
  );

  const register = useCallback(
    async (payload) => {
      const data = await api.register(payload);
      persistToken(data.token);
      setUser(data.user);
      return data.user;
    },
    [persistToken]
  );

  const loginWithGoogle = useCallback(
    async (credential) => {
      const data = await api.loginWithGoogle(credential);
      persistToken(data.token);
      setUser(data.user);
      return data.user;
    },
    [persistToken]
  );

  const logout = useCallback(async () => {
    persistToken(null);
    setUser(null);
    try {
      await api.logout();
    } catch {
      /* stateless token: nothing to clean up server side */
    }
  }, [persistToken]);

  const value = useMemo(
    () => ({ user, token, loading, login, register, loginWithGoogle, logout }),
    [user, token, loading, login, register, loginWithGoogle, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
