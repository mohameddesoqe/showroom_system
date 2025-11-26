/**
 * Configuration Page
 * @module renderer/pages/admin/ConfigPage
 */

import { useState, useEffect } from 'react';

function ConfigPage() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      const result = await window.electronAPI.getConfig();
      if (result.success) {
        setConfig(result.data);
      }
    } catch (error) {
      console.error('Failed to load config:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      const result = await window.electronAPI.updateConfig(config);
      if (result.success) {
        alert('Configuration saved successfully!');
      }
    } catch (error) {
      alert('Failed to save configuration: ' + error.message);
    }
  };

  if (loading || !config) {
    return <div>Loading configuration...</div>;
  }

  return (
    <div>
      <h1>Configuration</h1>

      <div className="card">
        <h3>Working Days</h3>
        <p>
          Current: <strong>{config.workingDays.join(', ')}</strong>
        </p>
      </div>

      <div className="card">
        <h3>Seasons & Working Hours</h3>
        {config.seasons.map((season, index) => (
          <div key={index} className="mb-2">
            <h4>{season.name.charAt(0).toUpperCase() + season.name.slice(1)}</h4>
            <p>
              <strong>Period:</strong> {season.startMonth}/{season.startDay} to {season.endMonth}/
              {season.endDay}
            </p>
            <p>
              <strong>Working Hours:</strong> {season.workingHours.start} - {season.workingHours.end}
            </p>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Limits</h3>
        <p>
          <strong>Max Users:</strong> {config.limits.maxUsers}
        </p>
        <p>
          <strong>Max Employees:</strong> {config.limits.maxEmployees}
        </p>
        <p>
          <strong>Max Clients:</strong> {config.limits.maxClients}
        </p>
      </div>

      <div className="card">
        <h3>Sync Configuration</h3>
        <div className="form-group">
          <label className="form-label">Remote Endpoint URL</label>
          <input
            type="text"
            className="form-control"
            value={config.sync.remoteEndpoint}
            onChange={(e) =>
              setConfig({
                ...config,
                sync: { ...config.sync, remoteEndpoint: e.target.value },
              })
            }
            placeholder="https://your-server.com/api/sync"
          />
        </div>
        <button className="btn btn-success" onClick={handleSave}>
          Save Configuration
        </button>
      </div>
    </div>
  );
}

export default ConfigPage;

