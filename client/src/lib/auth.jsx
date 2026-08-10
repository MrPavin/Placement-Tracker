import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { api, setToken, setUnauthorizedHandler } from './api.js';

const AuthContext = createContext(null);
const STORAGE_KEY = 'pt-auth';

const readStored = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeStored = (value) => {
  try {
    if (value) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable - session stays in memory only */
  }
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    const stored = readStored();
    if (stored?.token) setToken(stored.token);
    return stored;
  });
  const [loading, setLoading] = useState(Boolean(session?.token));

  const logout = useCallback(() => {
    setToken(null);
    writeStored(null);
    setSession(null);
  }, []);

  // A 401 from anywhere means the token is dead - clear it once, centrally.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      writeStored(null);
      setSession(null);
    });
  }, []);

  // Revalidate a restored token so a stale session cannot render a shell.
  useEffect(() => {
    if (!session?.token) {
      setLoading(false);
      return;
    }
    let active = true;
    api.get('/auth/me')
      .then(({ user }) => {
        if (!active) return;
        setSession((prev) => (prev ? { ...prev, user } : prev));
        writeStored({ token: session.token, user });
      })
      .catch(() => active && logout())
      .finally(() => active && setLoading(false));
    return () => { active = false; };
    // Only re-runs when the token itself changes.
  }, [session?.token, logout]);

  const authenticate = useCallback((token, user) => {
    setToken(token);
    writeStored({ token, user });
    setSession({ token, user });
    setLoading(false);
  }, []);

  const login = useCallback(async (email, password) => {
    const { token, user } = await api.post('/auth/login', { email, password });
    authenticate(token, user);
    return user;
  }, [authenticate]);

  const signup = useCallback(async (payload) => {
    const { token, user } = await api.post('/auth/signup', payload);
    authenticate(token, user);
    return user;
  }, [authenticate]);

  const value = useMemo(() => ({
    user: session?.user || null,
    token: session?.token || null,
    loading,
    login,
    signup,
    logout
  }), [session, loading, login, signup, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
