/**
 * Auth Context
 * @module renderer/context/AuthContext
 */

import { createContext, useState, useContext, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkCurrentUser();
  }, []);

  const checkCurrentUser = async () => {
    try {
      const result = await window.electronAPI.getCurrentUser();
      if (result.success && result.data) {
        setUser(result.data);
      }
    } catch (error) {
      console.error('Failed to get current user:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async (username, password, userType) => {
    const result = await window.electronAPI.login({ username, password, userType });
    if (result.success) {
      setUser(result.data);
      return result.data;
    }
    throw new Error(result.error || 'Login failed');
  };

  const logout = async () => {
    await window.electronAPI.logout();
    setUser(null);
  };

  const activateAdmin = async (username, password) => {
    const result = await window.electronAPI.activateAdmin({ username, password });
    if (result.success) {
      setUser(result.data.user);
      return result.data;
    }
    throw new Error(result.error || 'Admin activation failed');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, activateAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

