/**
 * First Run Screen Component
 * Handles admin activation on first launch
 */

import React, { useState } from 'react';
import '../styles/auth.css';

/**
 * FirstRunScreen component
 * @param {Object} props
 * @param {Function} props.onActivate - Admin activation handler
 * @returns {React.ReactElement}
 */
function FirstRunScreen({ onActivate }) {
  const [credential, setCredential] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isEmployeeMode, setIsEmployeeMode] = useState(false);
  const [hostAddress, setHostAddress] = useState('');
  const [isDiscovering, setIsDiscovering] = useState(false);

  /**
   * Handle admin activation
   * @param {Event} e
   */
  const handleAdminActivation = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await onActivate(credential);
    } catch (err) {
      setError(err.message || 'Admin activation failed.');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle auto-discovery of admin host
   */
  const handleAutoDiscover = async () => {
    setError('');
    setIsDiscovering(true);

    try {
      const result = await window.electron.invoke('network:discoverHost');
      if (result.success && result.host) {
        await window.electron.invoke('network:connectToHost', { host: result.host });
        window.location.reload();
      } else {
        setError('No admin host found on the network. Please enter manually.');
      }
    } catch (err) {
      setError(err.message || 'Discovery failed.');
    } finally {
      setIsDiscovering(false);
    }
  };

  /**
   * Handle manual host connection
   * @param {Event} e
   */
  const handleManualConnect = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await window.electron.invoke('network:connectToHost', { host: hostAddress });
      window.location.reload();
    } catch (err) {
      setError(err.message || 'Failed to connect to host.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isEmployeeMode) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1>Connect to Admin Host</h1>
          <p className="auth-subtitle">Searching for admin host on local network...</p>

          <div className="first-run-options">
            <button
              onClick={handleAutoDiscover}
              className="btn-primary btn-block"
              disabled={isDiscovering}
            >
              {isDiscovering ? 'Searching...' : 'Auto-Discover Admin Host'}
            </button>

            <div className="divider">OR</div>

            <form onSubmit={handleManualConnect} className="auth-form">
              <div className="form-group">
                <label htmlFor="hostAddress">Manual Host Address (IP:Port)</label>
                <input
                  id="hostAddress"
                  type="text"
                  placeholder="192.168.1.100:8443"
                  value={hostAddress}
                  onChange={(e) => setHostAddress(e.target.value)}
                  required
                  disabled={isLoading}
                />
              </div>

              {error && <div className="text-error">{error}</div>}

              <button type="submit" className="btn-primary btn-block" disabled={isLoading}>
                {isLoading ? 'Connecting...' : 'Connect'}
              </button>
            </form>

            <button onClick={() => setIsEmployeeMode(false)} className="btn-secondary btn-block">
              Back to Admin Setup
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Car Showroom System</h1>
        <p className="auth-subtitle">First Run Setup</p>

        <div className="first-run-options">
          <div className="setup-option">
            <h3>Admin Host Setup</h3>
            <p>Set up this machine as the admin host server</p>

            <form onSubmit={handleAdminActivation} className="auth-form">
              <div className="form-group">
                <label htmlFor="credential">Admin Credential</label>
                <input
                  id="credential"
                  type="password"
                  placeholder="Enter admin credential"
                  value={credential}
                  onChange={(e) => setCredential(e.target.value)}
                  required
                  disabled={isLoading}
                />
              </div>

              {error && <div className="text-error">{error}</div>}

              <button type="submit" className="btn-primary btn-block" disabled={isLoading}>
                {isLoading ? 'Activating...' : 'Activate as Admin Host'}
              </button>
            </form>
          </div>

          <div className="divider">OR</div>

          <div className="setup-option">
            <h3>Employee Client Setup</h3>
            <p>Connect this machine to an existing admin host</p>
            <button onClick={() => setIsEmployeeMode(true)} className="btn-secondary btn-block">
              Connect to Admin Host
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FirstRunScreen;

