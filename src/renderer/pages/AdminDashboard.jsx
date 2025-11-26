/**
 * Admin Dashboard
 * @module renderer/pages/AdminDashboard
 */

import { useState, useEffect } from 'react';
import { Routes, Route, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';
import UsersPage from './admin/UsersPage';
import EmployeesPage from './admin/EmployeesPage';
import CarsPage from './admin/CarsPage';
import BillsPage from './admin/BillsPage';
import BackupsPage from './admin/BackupsPage';
import ConfigPage from './admin/ConfigPage';
import '../styles/Dashboard.css';

function AdminDashboard() {
  const { user, logout } = useAuth();
  const { mode, syncStatus } = useNetwork();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ users: 0, employees: 0, cars: 0, bills: 0 });

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const [usersRes, employeesRes, carsRes, billsRes] = await Promise.all([
        window.electronAPI.getUsers(),
        window.electronAPI.getEmployees(),
        window.electronAPI.getCars(),
        window.electronAPI.getBills(),
      ]);

      setStats({
        users: usersRes.success ? usersRes.data.length : 0,
        employees: employeesRes.success ? employeesRes.data.length : 0,
        cars: carsRes.success ? carsRes.data.length : 0,
        bills: billsRes.success ? billsRes.data.length : 0,
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleBackupNow = async () => {
    try {
      const result = await window.electronAPI.createBackup();
      if (result.success) {
        alert('Backup created successfully!');
      }
    } catch (error) {
      alert('Backup failed: ' + error.message);
    }
  };

  const handlePushNow = async () => {
    try {
      const result = await window.electronAPI.pushNow();
      if (result.success) {
        alert(`Sync completed! ${result.data.synced || 0} changes pushed.`);
      }
    } catch (error) {
      alert('Sync failed: ' + error.message);
    }
  };

  return (
    <div className="dashboard-container">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>Car Showroom</h2>
          <span className="badge">{mode}</span>
        </div>

        <div className="sidebar-user">
          <p>
            <strong>{user?.username}</strong>
          </p>
          <p className="text-small">{user?.role}</p>
        </div>

        <nav className="sidebar-nav">
          <Link to="/admin" className="nav-link">
            Dashboard
          </Link>
          <Link to="/admin/users" className="nav-link">
            Users
          </Link>
          <Link to="/admin/employees" className="nav-link">
            Employees
          </Link>
          <Link to="/admin/cars" className="nav-link">
            Cars
          </Link>
          <Link to="/admin/bills" className="nav-link">
            Bills
          </Link>
          <Link to="/admin/backups" className="nav-link">
            Backups
          </Link>
          <Link to="/admin/config" className="nav-link">
            Configuration
          </Link>
        </nav>

        <div className="sidebar-footer">
          <button className="btn btn-secondary" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Routes>
          <Route
            path="/"
            element={
              <div>
                <h1>Admin Dashboard</h1>

                <div className="stats-grid">
                  <div className="stat-card">
                    <h3>{stats.users}</h3>
                    <p>Users</p>
                  </div>
                  <div className="stat-card">
                    <h3>{stats.employees}</h3>
                    <p>Employees</p>
                  </div>
                  <div className="stat-card">
                    <h3>{stats.cars}</h3>
                    <p>Cars</p>
                  </div>
                  <div className="stat-card">
                    <h3>{stats.bills}</h3>
                    <p>Bills</p>
                  </div>
                </div>

                <div className="card mt-2">
                  <h2 className="card-title">Sync Status</h2>
                  {syncStatus && (
                    <div>
                      <p>
                        <strong>Pending Changes:</strong> {syncStatus.pending || 0}
                      </p>
                      <p>
                        <strong>Synced:</strong> {syncStatus.synced || 0}
                      </p>
                      <p>
                        <strong>Last Sync:</strong>{' '}
                        {syncStatus.lastSyncTime
                          ? new Date(syncStatus.lastSyncTime).toLocaleString()
                          : 'Never'}
                      </p>
                    </div>
                  )}
                  <div className="flex gap-1 mt-1">
                    <button className="btn btn-primary" onClick={handleBackupNow}>
                      Run Backup Now
                    </button>
                    <button className="btn btn-success" onClick={handlePushNow}>
                      Push Changes Now
                    </button>
                  </div>
                </div>
              </div>
            }
          />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/employees" element={<EmployeesPage />} />
          <Route path="/cars" element={<CarsPage />} />
          <Route path="/bills" element={<BillsPage />} />
          <Route path="/backups" element={<BackupsPage />} />
          <Route path="/config" element={<ConfigPage />} />
        </Routes>
      </main>
    </div>
  );
}

export default AdminDashboard;

