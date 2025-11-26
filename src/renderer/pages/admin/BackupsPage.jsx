/**
 * Backups Page
 * @module renderer/pages/admin/BackupsPage
 */

import { useState, useEffect } from 'react';

function BackupsPage() {
  const [backups, setBackups] = useState([]);

  useEffect(() => {
    loadBackups();
  }, []);

  const loadBackups = async () => {
    try {
      const result = await window.electronAPI.getBackups();
      if (result.success) {
        setBackups(result.data);
      }
    } catch (error) {
      console.error('Failed to load backups:', error);
    }
  };

  const handleCreateBackup = async () => {
    try {
      const result = await window.electronAPI.createBackup();
      if (result.success) {
        alert('Backup created successfully!');
        await loadBackups();
      }
    } catch (error) {
      alert('Failed to create backup: ' + error.message);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  return (
    <div>
      <div className="flex-between mb-2">
        <h1>Backups</h1>
        <button className="btn btn-primary" onClick={handleCreateBackup}>
          Create Backup Now
        </button>
      </div>

      <div className="card">
        <h3>Backup History ({backups.length})</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Size</th>
              <th>Status</th>
              <th>Machine ID</th>
              <th>File Path</th>
            </tr>
          </thead>
          <tbody>
            {backups.map((backup) => (
              <tr key={backup.id}>
                <td>{new Date(backup.timestamp).toLocaleString()}</td>
                <td>{formatFileSize(backup.size)}</td>
                <td>
                  <span className={`badge badge-${backup.status === 'success' ? 'available' : 'sold'}`}>
                    {backup.status}
                  </span>
                </td>
                <td>{backup.machine_id}</td>
                <td title={backup.filepath}>{backup.filepath.split('/').pop()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default BackupsPage;

