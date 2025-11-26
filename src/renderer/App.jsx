/**
 * Main React Application Component
 * Handles routing between Admin, Employee, and First-Run screens
 */

import React, { useState, useEffect } from 'react';
import AdminDashboard from './components/AdminDashboard';
import EmployeeDashboard from './components/EmployeeDashboard';
import LoginScreen from './components/LoginScreen';
import FirstRunScreen from './components/FirstRunScreen';

/**
 * Main App component
 * @returns {React.ReactElement}
 */
function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFirstRun, setIsFirstRun] = useState(false);

  /**
   * Check current user session on mount
   */
  useEffect(() => {
    checkCurrentUser();
  }, []);

  /**
   * Check if user is already authenticated
   * @returns {Promise<void>}
   */
  const checkCurrentUser = async () => {
    try {
      const user = await window.electron.invoke('auth:getCurrentUser');
      if (user) {
        setCurrentUser(user);
      }
    } catch (error) {
      console.error('Failed to check current user:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle login
   * @param {string} username
   * @param {string} password
   * @returns {Promise<void>}
   */
  const handleLogin = async (username, password) => {
    try {
      const result = await window.electron.invoke('auth:login', { username, password });
      if (result.success) {
        setCurrentUser(result.user);
      } else {
        throw new Error(result.error || 'Login failed');
      }
    } catch (error) {
      throw error;
    }
  };

  /**
   * Handle logout
   * @returns {Promise<void>}
   */
  const handleLogout = async () => {
    try {
      await window.electron.invoke('auth:logout');
      setCurrentUser(null);
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  /**
   * Handle admin activation (first run)
   * @param {string} credential - Admin credential
   * @returns {Promise<void>}
   */
  const handleAdminActivation = async (credential) => {
    try {
      const result = await window.electron.invoke('auth:activateAdmin', { credential });
      if (result.success) {
        setIsFirstRun(false);
        setCurrentUser(result.user);
      } else {
        throw new Error(result.error || 'Admin activation failed');
      }
    } catch (error) {
      throw error;
    }
  };

  if (isLoading) {
    return (
      <div className="app-loading">
        <div className="spinner"></div>
        <p>Loading Car Showroom System...</p>
      </div>
    );
  }

  if (isFirstRun) {
    return <FirstRunScreen onActivate={handleAdminActivation} />;
  }

  if (!currentUser) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  // Route based on user role
  if (currentUser.role === 'admin') {
    return <AdminDashboard user={currentUser} onLogout={handleLogout} />;
  } else if (currentUser.role === 'employee') {
    return <EmployeeDashboard user={currentUser} onLogout={handleLogout} />;
  } else {
    return (
      <div className="app-error">
        <h2>Access Denied</h2>
        <p>Your role does not have permission to use this application.</p>
        <button onClick={handleLogout}>Logout</button>
      </div>
    );
  }
}

export default App;
