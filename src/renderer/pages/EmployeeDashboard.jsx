/**
 * Employee Dashboard
 * @module renderer/pages/EmployeeDashboard
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/Dashboard.css';

function EmployeeDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [cars, setCars] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCars();
  }, []);

  const loadCars = async () => {
    try {
      const result = await window.electronAPI.getCars();
      if (result.success) {
        setCars(result.data);
      }
    } catch (error) {
      console.error('Failed to load cars:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handlePrintBill = async (carId) => {
    // Create bill for this car
    try {
      const amount = prompt('Enter sale amount:');
      if (!amount) return;

      const result = await window.electronAPI.createBill({
        car_id: carId,
        employee_id: user.id,
        amount: parseFloat(amount),
        items: [{ description: 'Vehicle Sale', amount: parseFloat(amount) }],
      });

      if (result.success) {
        const pdfResult = await window.electronAPI.generatePDF({ billId: result.data.id });
        if (pdfResult.success) {
          alert('Bill generated successfully!');
          loadCars(); // Reload to show updated status
        }
      }
    } catch (error) {
      alert('Failed to generate bill: ' + error.message);
    }
  };

  const filteredCars = cars.filter((car) => {
    if (filter !== 'all' && car.status !== filter) {
      return false;
    }

    if (search) {
      const searchLower = search.toLowerCase();
      return (
        car.make.toLowerCase().includes(searchLower) ||
        car.model.toLowerCase().includes(searchLower) ||
        car.vin.toLowerCase().includes(searchLower) ||
        car.year.toString().includes(searchLower)
      );
    }

    return true;
  });

  return (
    <div className="dashboard-container">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>Car Showroom</h2>
        </div>

        <div className="sidebar-user">
          <p>
            <strong>{user?.name || user?.username}</strong>
          </p>
          <p className="text-small">Employee</p>
        </div>

        <div className="sidebar-footer">
          <button className="btn btn-secondary" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <h1>Vehicle Inventory</h1>

        <div className="filters">
          <div className="form-group">
            <label className="form-label">Filter by Status</label>
            <select className="form-control" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="sold">Sold</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Search</label>
            <input
              type="text"
              className="form-control"
              placeholder="Search by make, model, VIN, or year..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <p>Loading cars...</p>
        ) : (
          <div className="cars-grid">
            {filteredCars.map((car) => (
              <div key={car.id} className="car-card">
                <h3>
                  {car.make} {car.model}
                </h3>
                <p>
                  <strong>Year:</strong> {car.year}
                </p>
                <p>
                  <strong>VIN:</strong> {car.vin}
                </p>
                <p>
                  <strong>Status:</strong>{' '}
                  <span className={`badge badge-${car.status}`}>{car.status}</span>
                </p>

                {car.status === 'available' && (
                  <button className="btn btn-primary mt-1" onClick={() => handlePrintBill(car.id)}>
                    Create Bill
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {filteredCars.length === 0 && !loading && <p>No cars found.</p>}
      </main>
    </div>
  );
}

export default EmployeeDashboard;

