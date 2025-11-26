/**
 * Sync Service
 * Manages delta synchronization with remote endpoint
 */

const https = require('https');
const http = require('http');

/**
 * SyncService class
 * Handles pushing change logs to remote endpoint
 */
class SyncService {
  /**
   * Creates a SyncService instance
   * @param {Object} services - Application services
   */
  constructor(services) {
    this.services = services;
    this.isSyncing = false;
    this.lastSyncTime = null;
    this.syncErrors = [];
  }

  /**
   * Push unsynced changes to remote endpoint
   * @returns {Promise<Object>} Sync result
   */
  async pushChanges() {
    if (this.isSyncing) {
      console.log('Sync already in progress');
      return {
        success: false,
        error: 'Sync already in progress',
      };
    }

    const remoteEndpoint = this.services.config.get('sync.remoteEndpoint', '');
    
    if (!remoteEndpoint) {
      console.log('No remote endpoint configured, skipping sync');
      return {
        success: true,
        skipped: true,
        message: 'No remote endpoint configured',
      };
    }

    this.isSyncing = true;

    try {
      console.log('Starting sync to remote endpoint...');
      
      // Get unsynced changes
      const changes = this.services.repositories.changeLogRepository.getUnsyncedChanges(100);
      
      if (changes.length === 0) {
        console.log('No unsynced changes to push');
        this.lastSyncTime = new Date().toISOString();
        return {
          success: true,
          pushed: 0,
          message: 'No unsynced changes',
        };
      }
      
      console.log(`Pushing ${changes.length} unsynced changes...`);
      
      // Push changes to remote endpoint
      const result = await this.sendChangesToRemote(remoteEndpoint, changes);
      
      if (result.success) {
        // Mark changes as synced
        const ids = changes.map((c) => c.id);
        this.services.repositories.changeLogRepository.markAsSynced(ids);
        
        this.lastSyncTime = new Date().toISOString();
        this.syncErrors = [];
        
        console.log(`Successfully synced ${changes.length} changes`);
        
        return {
          success: true,
          pushed: changes.length,
          message: `Synced ${changes.length} changes`,
        };
      } else {
        throw new Error(result.error || 'Remote sync failed');
      }
    } catch (error) {
      console.error('Sync failed:', error);
      
      this.syncErrors.push({
        timestamp: new Date().toISOString(),
        error: error.message,
      });
      
      // Keep only last 10 errors
      if (this.syncErrors.length > 10) {
        this.syncErrors = this.syncErrors.slice(-10);
      }
      
      return {
        success: false,
        error: error.message,
      };
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Send changes to remote endpoint
   * @param {string} endpoint - Remote endpoint URL
   * @param {Array<Object>} changes - Array of change log entries
   * @returns {Promise<Object>} Request result
   */
  async sendChangesToRemote(endpoint, changes) {
    return new Promise((resolve) => {
      try {
        const url = new URL(endpoint);
        const isHttps = url.protocol === 'https:';
        const client = isHttps ? https : http;
        
        const postData = JSON.stringify({ changes });
        
        const options = {
          hostname: url.hostname,
          port: url.port || (isHttps ? 443 : 80),
          path: url.pathname,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData),
          },
          timeout: 30000, // 30 second timeout
        };
        
        // Allow self-signed certificates for HTTPS
        if (isHttps) {
          options.rejectUnauthorized = false;
        }
        
        const req = client.request(options, (res) => {
          let data = '';
          
          res.on('data', (chunk) => {
            data += chunk;
          });
          
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              try {
                const result = JSON.parse(data);
                resolve(result);
              } catch (parseError) {
                resolve({ success: true });
              }
            } else {
              resolve({
                success: false,
                error: `HTTP ${res.statusCode}: ${data}`,
              });
            }
          });
        });
        
        req.on('error', (error) => {
          resolve({
            success: false,
            error: error.message,
          });
        });
        
        req.on('timeout', () => {
          req.destroy();
          resolve({
            success: false,
            error: 'Request timeout',
          });
        });
        
        req.write(postData);
        req.end();
      } catch (error) {
        resolve({
          success: false,
          error: error.message,
        });
      }
    });
  }

  /**
   * Get sync status
   * @returns {Object} Sync status information
   */
  getSyncStatus() {
    const unsyncedCount = this.services.repositories.changeLogRepository
      .getUnsyncedChanges(1)
      .length > 0
      ? this.services.repositories.changeLogRepository.countBy({ synced: 0 })
      : 0;
    
    return {
      isSyncing: this.isSyncing,
      lastSyncTime: this.lastSyncTime,
      unsyncedChanges: unsyncedCount,
      recentErrors: this.syncErrors,
      remoteEndpoint: this.services.config.get('sync.remoteEndpoint', ''),
    };
  }

  /**
   * Test remote endpoint connection
   * @returns {Promise<Object>} Test result
   */
  async testRemoteConnection() {
    const endpoint = this.services.config.get('sync.remoteEndpoint', '');
    
    if (!endpoint) {
      return {
        success: false,
        error: 'No remote endpoint configured',
      };
    }
    
    try {
      const result = await this.sendChangesToRemote(endpoint, []);
      return {
        success: result.success,
        message: result.success ? 'Connection successful' : result.error,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

module.exports = SyncService;
