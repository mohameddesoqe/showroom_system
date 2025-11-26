/**
 * Cars Management Page
 * @module renderer/pages/admin/CarsPage
 */

import { useState, useEffect } from 'react';

function CarsPage() {
  const [cars, setCars] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    vin: '',
    make: '',
    model: '',
    year: new Date().getFullYear(),
    status: 'available',
  });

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
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const result = await window.electronAPI.createCar(formData);
      if (result.success) {
        setFormData({
          vin: '',
          make: '',
          model: '',
          year: new Date().getFullYear(),
          status: 'available',
        });
        setShowForm(false);
        await loadCars();
      }
    } catch (error) {
      alert('Failed to create car: ' + error.message);
    }
  };

  const handleDelete = async (carId) => {
    if (!confirm('Are you sure you want to delete this car?')) return;

    try {
      await window.electronAPI.deleteCar(carId);
      await loadCars();
    } catch (error) {
      alert('Failed to delete car: ' + error.message);
    }
  };

  return (
    <div>
      <div className="flex-between mb-2">
        <h1>Cars Management</h1>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'Add Car'}
        </button>
      </div>

      {showForm && (
        <div className="card mb-2">
          <h3>Add New Car</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">VIN</label>
              <input
                type="text"
                className="form-control"
                value={formData.vin}
                onChange={(e) => setFormData({ ...formData, vin: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Make</label>
              <input
                type="text"
                className="form-control"
                value={formData.make}
                onChange={(e) => setFormData({ ...formData, make: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Model</label>
              <input
                type="text"
                className="form-control"
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Year</label>
              <input
                type="number"
                className="form-control"
                value={formData.year}
                onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) })}
                required
                min="1900"
                max="2100"
              />
            </div>
            <button type="submit" className="btn btn-success">
              Add Car
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <h3>Cars ({cars.length})</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Make</th>
              <th>Model</th>
              <th>Year</th>
              <th>VIN</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {cars.map((car) => (
              <tr key={car.id}>
                <td>{car.make}</td>
                <td>{car.model}</td>
                <td>{car.year}</td>
                <td>{car.vin}</td>
                <td>
                  <span className={`badge badge-${car.status}`}>{car.status}</span>
                </td>
                <td>
                  <button className="btn btn-danger" onClick={() => handleDelete(car.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default CarsPage;

