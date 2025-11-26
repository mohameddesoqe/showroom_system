/**
 * Network Context
 * @module renderer/context/NetworkContext
 */

import { createContext, useState, useContext, useEffect } from 'react';

const NetworkContext = createContext(null);

export function NetworkProvider({ children }) {
  const [mode, setMode] = useState('standalone');
  const [clients, setClients] = useState([]);
  const [syncStatus, setSyncStatus] = useState(null);

  useEffect(() => {
    loadNetworkMode();
    loadSyncStatus();
    
    // Poll sync status every 30 seconds
    const interval = setInterval(loadSyncStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadNetworkMode = async () => {
    try {
      const result = await window.electronAPI.getNetworkMode();
      if (result.success) {
        setMode(result.data);
      }
    } catch (error) {
      console.error('Failed to get network mode:', error);
    }
  };

  const loadSyncStatus = async () => {
    try {
      const result = await window.electronAPI.getSyncStatus();
      if (result.success) {
        setSyncStatus(result.data);
      }
    } catch (error) {
      console.error('Failed to get sync status:', error);
    }
  };

  const discoverHost = async () => {
    const result = await window.electronAPI.discoverHost();
    if (result.success && result.data) {
      return result.data;
    }
    return null;
  };

  const connectToHost = async (hostInfo) => {
    const result = await window.electronAPI.connectToHost(hostInfo);
    if (result.success) {
      await loadNetworkMode();
      return true;
    }
    return false;
  };

  return (
    <NetworkContext.Provider
      value={{
        mode,
        clients,
        syncStatus,
        loadNetworkMode,
        loadSyncStatus,
        discoverHost,
        connectToHost,
      }}
    >
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork() {
  const context = useContext(NetworkContext);
  if (!context) {
    throw new Error('useNetwork must be used within NetworkProvider');
  }
  return context;
}

