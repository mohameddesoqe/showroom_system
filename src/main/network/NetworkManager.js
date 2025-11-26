/**
 * Network Manager
 * @module main/network/NetworkManager
 */

const express = require('express');
const https = require('https');
const http = require('http');
const helmet = require('helmet');
const { Bonjour } = require('bonjour-service');
const dgram = require('dgram');
const fs = require('fs').promises;
const path = require('path');
const { generateSelfSignedCert } = require('./tlsUtils');

/**
 * NetworkManager class
 * Handles LAN discovery, server hosting, and client connections
 */
class NetworkManager {
  /**
   * @param {Object} config - Application configuration
   * @param {AuthService} authService - Auth service
   * @param {Object} repositories - Repositories
   */
  constructor(config, authService, repositories) {
    this.config = config;
    this.authService = authService;
    this.repositories = repositories;
    this.mode = 'standalone'; // 'standalone', 'host', 'client'
    this.server = null;
    this.bonjour = null;
    this.bonjourService = null;
    this.connectedClients = [];
    this.hostInfo = null;
  }

  /**
   * Get network mode
   * @returns {string}
   */
  getMode() {
    return this.mode;
  }

  /**
   * Check if this instance is host
   * @returns {boolean}
   */
  isHost() {
    return this.mode === 'host';
  }

  /**
   * Get machine ID
   * @returns {string}
   */
  getMachineId() {
    return this.authService.getMachineId();
  }

  /**
   * Start as admin host
   * @returns {Promise<void>}
   */
  async startAsHost() {
    if (this.mode === 'host') {
      console.info('Already running as host');
      return;
    }

    console.info('Starting as Admin Host...');

    try {
      // Create Express app
      const app = express();
      app.use(express.json());
      app.use(helmet());

      // Setup routes
      this._setupHostRoutes(app);

      // Create server with TLS if enabled
      if (this.config.security.tlsEnabled) {
        const tlsOptions = await this._getTLSOptions();
        this.server = https.createServer(tlsOptions, app);
      } else {
        this.server = http.createServer(app);
      }

      const port = this.config.server.port;

      // Start server
      await new Promise((resolve, reject) => {
        this.server.listen(port, () => {
          console.info(`Admin Host server started on port ${port}`);
          resolve();
        });

        this.server.on('error', reject);
      });

      // Start mDNS advertisement
      await this._startMDNSAdvertisement();

      // Start UDP broadcast advertisement (fallback)
      this._startUDPBroadcast();

      this.mode = 'host';
      console.info('Admin Host started successfully');
    } catch (error) {
      console.error('Failed to start as host:', error);
      throw error;
    }
  }

  /**
   * Discover admin host on LAN
   * @returns {Promise<Object|null>}
   */
  async discoverHost() {
    console.info('Searching for Admin Host on LAN...');

    // Try mDNS discovery first
    const mdnsHost = await this._discoverViaMDNS();
    if (mdnsHost) {
      return mdnsHost;
    }

    // Fallback to UDP broadcast
    const udpHost = await this._discoverViaUDP();
    return udpHost;
  }

  /**
   * Connect to admin host
   * @param {Object} hostInfo - Host information {host, port}
   * @returns {Promise<boolean>}
   */
  async connectToHost(hostInfo) {
    console.info(`Connecting to Admin Host at ${hostInfo.host}:${hostInfo.port}...`);

    try {
      // Test connection
      const response = await this._testHostConnection(hostInfo);
      
      if (response.success) {
        this.hostInfo = hostInfo;
        this.mode = 'client';
        console.info('Successfully connected to Admin Host');
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to connect to host:', error);
      return false;
    }
  }

  /**
   * Get connected clients (for host mode)
   * @returns {Array}
   */
  getConnectedClients() {
    return [...this.connectedClients];
  }

  /**
   * Shutdown network services
   * @returns {Promise<void>}
   */
  async shutdown() {
    console.info('Shutting down network services...');

    if (this.bonjourService) {
      this.bonjourService.stop();
    }

    if (this.bonjour) {
      this.bonjour.destroy();
    }

    if (this.server) {
      await new Promise((resolve) => {
        this.server.close(resolve);
      });
    }

    console.info('Network services shut down');
  }

  /**
   * Setup host routes
   * @private
   * @param {Express} app - Express app
   */
  _setupHostRoutes(app) {
    // Health check
    app.get('/health', (req, res) => {
      res.json({
        success: true,
        mode: 'host',
        machineId: this.getMachineId(),
      });
    });

    // Get cars (employee access)
    app.get('/api/cars', (req, res) => {
      try {
        const cars = this.repositories.cars.getAllCars();
        res.json({ success: true, data: cars });
      } catch (error) {
        res.status(500).json({ success: false, error: error.message });
      }
    });

    // Create bill (employee access)
    app.post('/api/bills', (req, res) => {
      try {
        const billId = this.repositories.bills.createBill(req.body);
        
        // Update car status
        if (req.body.car_id) {
          this.repositories.cars.updateStatus(req.body.car_id, 'sold');
        }
        
        const bill = this.repositories.bills.getBillById(billId);
        res.json({ success: true, data: bill });
      } catch (error) {
        res.status(500).json({ success: false, error: error.message });
      }
    });

    // Sync endpoint (receive changes from remote)
    app.post('/api/sync', (req, res) => {
      try {
        const { changes } = req.body;
        console.info(`Received ${changes.length} changes from remote`);
        
        // Process changes
        // TODO: Implement change processing logic
        
        res.json({ success: true, processed: changes.length });
      } catch (error) {
        res.status(500).json({ success: false, error: error.message });
      }
    });
  }

  /**
   * Get TLS options
   * @private
   * @returns {Promise<Object>}
   */
  async _getTLSOptions() {
    const certPath = path.join(require('electron').app.getPath('userData'), 'cert.pem');
    const keyPath = path.join(require('electron').app.getPath('userData'), 'key.pem');

    try {
      // Try to load existing cert
      const cert = await fs.readFile(certPath, 'utf-8');
      const key = await fs.readFile(keyPath, 'utf-8');
      return { cert, key };
    } catch (error) {
      // Generate new self-signed certificate
      console.info('Generating self-signed certificate...');
      const { cert, key } = await generateSelfSignedCert();
      
      await fs.writeFile(certPath, cert, 'utf-8');
      await fs.writeFile(keyPath, key, 'utf-8');
      
      return { cert, key };
    }
  }

  /**
   * Start mDNS advertisement
   * @private
   * @returns {Promise<void>}
   */
  async _startMDNSAdvertisement() {
    try {
      this.bonjour = new Bonjour();
      
      this.bonjourService = this.bonjour.publish({
        name: this.config.server.serviceName,
        type: 'http',
        port: this.config.server.port,
        txt: {
          machineId: this.getMachineId(),
          version: this.config.app.version,
        },
      });

      console.info('mDNS advertisement started');
    } catch (error) {
      console.warn('mDNS advertisement failed:', error);
    }
  }

  /**
   * Start UDP broadcast advertisement
   * @private
   */
  _startUDPBroadcast() {
    try {
      const socket = dgram.createSocket('udp4');
      const port = this.config.server.discoveryPort;

      socket.bind(port, () => {
        socket.setBroadcast(true);
        
        // Send broadcast every 5 seconds
        setInterval(() => {
          const message = JSON.stringify({
            type: 'car-showroom-host',
            port: this.config.server.port,
            machineId: this.getMachineId(),
          });

          socket.send(message, port, '255.255.255.255', (err) => {
            if (err) {
              console.warn('UDP broadcast error:', err);
            }
          });
        }, 5000);
      });

      console.info('UDP broadcast advertisement started');
    } catch (error) {
      console.warn('UDP broadcast failed:', error);
    }
  }

  /**
   * Discover host via mDNS
   * @private
   * @returns {Promise<Object|null>}
   */
  async _discoverViaMDNS() {
    return new Promise((resolve) => {
      try {
        const bonjour = new Bonjour();
        const browser = bonjour.find({ type: 'http' });

        const timeout = setTimeout(() => {
          browser.stop();
          bonjour.destroy();
          resolve(null);
        }, 5000);

        browser.on('up', (service) => {
          if (service.name === this.config.server.serviceName) {
            clearTimeout(timeout);
            browser.stop();
            bonjour.destroy();

            resolve({
              host: service.referer.address,
              port: service.port,
              machineId: service.txt?.machineId,
            });
          }
        });
      } catch (error) {
        console.warn('mDNS discovery failed:', error);
        resolve(null);
      }
    });
  }

  /**
   * Discover host via UDP broadcast
   * @private
   * @returns {Promise<Object|null>}
   */
  async _discoverViaUDP() {
    return new Promise((resolve) => {
      try {
        const socket = dgram.createSocket('udp4');
        const port = this.config.server.discoveryPort;

        const timeout = setTimeout(() => {
          socket.close();
          resolve(null);
        }, 5000);

        socket.on('message', (msg, rinfo) => {
          try {
            const data = JSON.parse(msg.toString());
            
            if (data.type === 'car-showroom-host') {
              clearTimeout(timeout);
              socket.close();

              resolve({
                host: rinfo.address,
                port: data.port,
                machineId: data.machineId,
              });
            }
          } catch (error) {
            // Ignore invalid messages
          }
        });

        socket.bind(port);
      } catch (error) {
        console.warn('UDP discovery failed:', error);
        resolve(null);
      }
    });
  }

  /**
   * Test connection to host
   * @private
   * @param {Object} hostInfo - Host info
   * @returns {Promise<Object>}
   */
  async _testHostConnection(hostInfo) {
    return new Promise((resolve, reject) => {
      const protocol = this.config.security.tlsEnabled ? https : http;
      
      const options = {
        hostname: hostInfo.host,
        port: hostInfo.port,
        path: '/health',
        method: 'GET',
        rejectUnauthorized: false,
      };

      const req = protocol.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            resolve(result);
          } catch (error) {
            reject(error);
          }
        });
      });

      req.on('error', reject);
      req.setTimeout(5000, () => {
        req.destroy();
        reject(new Error('Connection timeout'));
      });

      req.end();
    });
  }
}

module.exports = { NetworkManager };

