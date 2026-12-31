import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getCurrentUser, logout } from '../data/account';

// user is null for guests. isChecking is true until we know which it is.
export const AuthContext = createContext({ user: null, isChecking: false, setUser: () => {}, logOut: () => {} });

export const useAuth = () => useContext(AuthContext);

export const isModerator = (user) => ['moderator', 'admin'].includes(user?.role);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch(() => {}) // Pages show their own message when the API is down
      .finally(() => setIsChecking(false));
  }, []);

  const logOut = useCallback(async () => {
    await logout();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, isChecking, setUser, logOut }), [user, isChecking, logOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
