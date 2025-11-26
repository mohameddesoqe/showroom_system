/**
 * Employee Dashboard Component
 * Main interface for employee users
 */

import React from 'react';
import '../styles/dashboard.css';

/**
 * EmployeeDashboard component
 * @param {Object} props
 * @param {Object} props.user - Current user
 * @param {Function} props.onLogout - Logout handler
 * @returns {React.ReactElement}
 */
function EmployeeDashboard({ user, onLogout }) {
  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <h1>Car Showroom - Employee Dashboard</h1>
          <div className="header-actions">
            <span className="user-info">Welcome, {user.username}</span>
            <button onClick={onLogout} className="btn-secondary">
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="dashboard-layout">
        <main className="dashboard-content full-width">
          <div className="card">
            <h2>Cars Inventory</h2>
            <p>Employee car viewing interface will appear here.</p>
          </div>
        </main>
      </div>
    </div>
  );
}

export default EmployeeDashboard;

