/**
 * Admin Dashboard Component
 * Main interface for admin users
 */

import React, { useState } from 'react';
import '../styles/dashboard.css';

/**
 * AdminDashboard component
 * @param {Object} props
 * @param {Object} props.user - Current user
 * @param {Function} props.onLogout - Logout handler
 * @returns {React.ReactElement}
 */
function AdminDashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <h1>Car Showroom - Admin Dashboard</h1>
          <div className="header-actions">
            <span className="user-info">Welcome, {user.username}</span>
            <button onClick={onLogout} className="btn-secondary">
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="dashboard-layout">
        <nav className="dashboard-nav">
          <button
            className={activeTab === 'overview' ? 'nav-item active' : 'nav-item'}
            onClick={() => setActiveTab('overview')}
          >
            Overview
          </button>
          <button
            className={activeTab === 'cars' ? 'nav-item active' : 'nav-item'}
            onClick={() => setActiveTab('cars')}
          >
            Cars
          </button>
          <button
            className={activeTab === 'users' ? 'nav-item active' : 'nav-item'}
            onClick={() => setActiveTab('users')}
          >
            Users
          </button>
          <button
            className={activeTab === 'employees' ? 'nav-item active' : 'nav-item'}
            onClick={() => setActiveTab('employees')}
          >
            Employees
          </button>
          <button
            className={activeTab === 'bills' ? 'nav-item active' : 'nav-item'}
            onClick={() => setActiveTab('bills')}
          >
            Bills
          </button>
          <button
            className={activeTab === 'config' ? 'nav-item active' : 'nav-item'}
            onClick={() => setActiveTab('config')}
          >
            Configuration
          </button>
          <button
            className={activeTab === 'backup' ? 'nav-item active' : 'nav-item'}
            onClick={() => setActiveTab('backup')}
          >
            Backup & Sync
          </button>
        </nav>

        <main className="dashboard-content">
          {activeTab === 'overview' && <OverviewTab />}
          {activeTab === 'cars' && <CarsTab />}
          {activeTab === 'users' && <UsersTab />}
          {activeTab === 'employees' && <EmployeesTab />}
          {activeTab === 'bills' && <BillsTab />}
          {activeTab === 'config' && <ConfigTab />}
          {activeTab === 'backup' && <BackupTab />}
        </main>
      </div>
    </div>
  );
}

// Placeholder tab components (to be fully implemented)
function OverviewTab() {
  return <div className="card"><h2>Overview</h2><p>Dashboard statistics will appear here.</p></div>;
}

function CarsTab() {
  return <div className="card"><h2>Cars Management</h2><p>Car CRUD interface will appear here.</p></div>;
}

function UsersTab() {
  return <div className="card"><h2>Users Management</h2><p>User management interface will appear here.</p></div>;
}

function EmployeesTab() {
  return <div className="card"><h2>Employees Management</h2><p>Employee management interface will appear here.</p></div>;
}

function BillsTab() {
  return <div className="card"><h2>Bills</h2><p>Bills management interface will appear here.</p></div>;
}

function ConfigTab() {
  return <div className="card"><h2>Configuration</h2><p>System configuration will appear here.</p></div>;
}

function BackupTab() {
  return <div className="card"><h2>Backup & Sync</h2><p>Backup management will appear here.</p></div>;
}

export default AdminDashboard;

