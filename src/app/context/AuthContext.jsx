import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as auth from '../api/auth';
import { onSessionExpired } from '../api/client';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, status: 'loading', error: null });
  const version = useRef(0);
  const restore = useCallback(() => {
    const current = ++version.current;
    return auth.getCurrentUser().then((user) => {
      if (current === version.current) setState({ user, status: 'authenticated', error: null });
    }).catch((error) => {
      if (current === version.current) setState({ user: null, status: error.status === 401 ? 'anonymous' : 'error', error: error.status === 401 ? null : error.message });
    });
  }, []);
  const invalidate = useCallback(() => { version.current++; }, []);
  useEffect(() => {
    const unsubscribe = onSessionExpired(() => {
      version.current++;
      setState({ user: null, status: 'anonymous', error: null });
    });
    void restore();
    return () => { invalidate(); unsubscribe(); };
  }, [restore, invalidate]);
  async function authenticate(action, values) {
    const current = ++version.current;
    const user = await action(values);
    if (current === version.current) setState({ user, status: 'authenticated', error: null });
    return user;
  }
  async function logout() {
    ++version.current;
    await auth.logout();
    setState({ user: null, status: 'anonymous', error: null });
  }
  function updateUser(patch) {
    setState((current) => current.status === 'authenticated'
      ? { ...current, user: { ...current.user, ...patch } }
      : current);
  }
  return <AuthContext.Provider value={{ ...state, restore: () => {
    setState({ user: null, status: 'loading', error: null });
    return restore();
  },
    login: (values) => authenticate(auth.login, values),
    signUp: (values) => authenticate(auth.signUp, values), logout, updateUser }}>
    {children}
  </AuthContext.Provider>;
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider가 필요합니다.');
  return context;
}
