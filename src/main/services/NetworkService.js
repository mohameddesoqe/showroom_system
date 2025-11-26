/**
 * Network Service
 * Manages LAN discovery and REST server for admin host
 */

const express = require('express');
const https = require('https');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const Bonjour = require('bonjour-service');
const dgram = require('dgram');
const path = require('path');
const fs = require('fs');
const { generateSelfSignedCertificate, saveCertificate, loadCertificate } = require('../utils/tlsUtils');

/**
 * NetworkService class
 * Handles admin host server and client discovery
 */
class NetworkService {
  /**
   * Creates a NetworkService instance
   * @param {Object} services - Application services
   */
  constructor(services) {
    this.services = services;
    this.server = null;
    this.httpsServer = null;
    this.bonjour = null;
    this.bonjourService = null;
    this.udpServer = null;
    this.connectedClients = new Map();
    this.isRunning = false;
    this.maxClients = services.config.get('app.maxClients', 3);
  }

  /**
   * Start admin host server
   * @param {string} appDataPath - Path to app data directory
   * @returns {Promise<void>}
   */
  async startAdminHost(appDataPath) {
    if (this.isRunning) {
      console.log('Network service already running');
      return;
    }

    const port = this.services.config.get('server.port', 8443);
    const tlsEnabled = this.services.config.get('server.tlsEnabled', true);

    // Generate or load TLS certificate
    const certPath = path.join(appDataPath, 'server.cert');
    const keyPath = path.join(appDataPath, 'server.key');

    let credentials = loadCertificate(certPath, keyPath);
    if (!credentials) {
      console.log('Generating self-signed certificate...');
      credentials = generateSelfSignedCertificate({
        commonName: 'CarShowroom Admin Host',
        organization: 'CarShowroom',
        validityDays: 365,
      });
      saveCertificate(credentials, certPath, keyPath);
      console.log('Certificate saved to:', certPath);
    }

    // Create Express app
    this.server = express();
    
    // Middleware
    this.server.use(helmet({
      contentSecurityPolicy: false, // Allow for API use
    }));
    this.server.use(compression());
    this.server.use(cors({
      origin: true,
      credentials: true,
    }));
    this.server.use(express.json({ limit: '10mb' }));

    // Register API routes
    this.registerRoutes();

    // Create HTTPS server
    if (tlsEnabled) {
      this.httpsServer = https.createServer(
        {
          cert: credentials.certificate,
          key: credentials.privateKey,
        },
        this.server
      );
    }

    // Start server
    const serverInstance = tlsEnabled ? this.httpsServer : this.server;
    
    await new Promise((resolve, reject) => {
      serverInstance.listen(port, '0.0.0.0', (err) => {
        if (err) {
          reject(err);
        } else {
          console.log(`Admin host server listening on port ${port} (${tlsEnabled ? 'HTTPS' : 'HTTP'})`);
          resolve();
        }
      });
    });

    // Start mDNS advertisement
    this.startMDNSAdvertisement(port);

    // Start UDP broadcast
    this.startUDPBroadcast(port);

    this.isRunning = true;
  }

  /**
   * Register API routes
   * @returns {void}
   */
  registerRoutes() {
    // Health check
    this.server.get('/health', (req, res) => {
      res.json({ status: 'ok', service: 'CarShowroom Admin Host' });
    });

    // Client registration
    this.server.post('/api/register', this.handleClientRegister.bind(this));

    // Client heartbeat
    this.server.post('/api/heartbeat', this.handleClientHeartbeat.bind(this));

    // Sync endpoints
    this.server.get('/api/cars', this.handleGetCars.bind(this));
    this.server.get('/api/cars/:id', this.handleGetCar.bind(this));
    this.server.post('/api/bills', this.handleCreateBill.bind(this));
    
    // Change log sync
    this.server.post('/api/sync/push', this.handleSyncPush.bind(this));

    // 404 handler
    this.server.use((req, res) => {
      res.status(404).json({ error: 'Not found' });
    });

    // Error handler
    this.server.use((err, req, res, _next) => {
      console.error('API error:', err);
      res.status(500).json({ error: 'Internal server error' });
    });
  }

  /**
   * Handle client registration
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   * @returns {void}
   */
  handleClientRegister(req, res) {
    const { clientId, username } = req.body;

    if (!clientId || !username) {
      return res.status(400).json({ error: 'Client ID and username are required' });
    }

    // Check max clients
    if (this.connectedClients.size >= this.maxClients && !this.connectedClients.has(clientId)) {
      return res.status(403).json({ 
        error: `Maximum ${this.maxClients} employee clients allowed`,
        maxClients: this.maxClients,
      });
    }

    // Register client
    this.connectedClients.set(clientId, {
      username,
      connectedAt: new Date().toISOString(),
      lastHeartbeat: new Date().toISOString(),
    });

    console.log(`Client registered: ${username} (${clientId})`);

    res.json({
      success: true,
      message: 'Client registered successfully',
      machineId: this.services.repositories.appStateRepository.getMachineId(),
    });
  }

  /**
   * Handle client heartbeat
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   * @returns {void}
   */
  handleClientHeartbeat(req, res) {
    const { clientId } = req.body;

    if (!clientId) {
      return res.status(400).json({ error: 'Client ID is required' });
    }

    const client = this.connectedClients.get(clientId);
    if (!client) {
      return res.status(404).json({ error: 'Client not registered' });
    }

    // Update last heartbeat
    client.lastHeartbeat = new Date().toISOString();

    res.json({ success: true });
  }

  /**
   * Handle get cars
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   * @returns {void}
   */
  handleGetCars(req, res) {
    try {
      const cars = this.services.repositories.carRepository.getAllCars();
      res.json({ success: true, data: cars });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Handle get car by ID
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   * @returns {void}
   */
  handleGetCar(req, res) {
    try {
      const car = this.services.repositories.carRepository.getCarById(parseInt(req.params.id));
      if (!car) {
        return res.status(404).json({ error: 'Car not found' });
      }
      res.json({ success: true, data: car });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Handle create bill
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   * @returns {void}
   */
  handleCreateBill(req, res) {
    try {
      const bill = this.services.repositories.billRepository.createBill(req.body);
      res.json({ success: true, data: bill });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  }

  /**
   * Handle sync push from remote
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   * @returns {void}
   */
  handleSyncPush(req, res) {
    try {
      const { changes } = req.body;
      if (!Array.isArray(changes)) {
        return res.status(400).json({ error: 'Changes must be an array' });
      }

      // Process changes (idempotent)
      // This would be implemented in SyncService
      res.json({ success: true, processed: changes.length });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Start mDNS advertisement
   * @param {number} port - Server port
   * @returns {void}
   */
  startMDNSAdvertisement(port) {
    try {
      this.bonjour = new Bonjour();
      const serviceName = this.services.config.get('discovery.serviceName', 'carshowroom');
      
      this.bonjourService = this.bonjour.publish({
        name: serviceName,
        type: 'http',
        port: port,
        txt: {
          version: '1.0.0',
          service: 'CarShowroom Admin Host',
        },
      });

      console.log(`mDNS advertisement started for ${serviceName}`);
    } catch (error) {
      console.error('Failed to start mDNS advertisement:', error);
    }
  }

  /**
   * Start UDP broadcast for discovery
   * @param {number} port - Server port
   * @returns {void}
   */
  startUDPBroadcast(port) {
    try {
      const udpPort = this.services.config.get('discovery.udpPort', 8444);
      const broadcastInterval = this.services.config.get('discovery.broadcastInterval', 5000);
      
      this.udpServer = dgram.createSocket('udp4');
      
      this.udpServer.bind(udpPort, () => {
        this.udpServer.setBroadcast(true);
        console.log(`UDP broadcast started on port ${udpPort}`);
        
        // Send broadcast periodically
        setInterval(() => {
          const message = JSON.stringify({
            service: 'CarShowroom Admin Host',
            port: port,
            machineId: this.services.repositories.appStateRepository.getMachineId(),
          });
          
          this.udpServer.send(message, 0, message.length, udpPort, '255.255.255.255', (err) => {
            if (err) {
              console.error('UDP broadcast error:', err);
            }
          });
        }, broadcastInterval);
      });
    } catch (error) {
      console.error('Failed to start UDP broadcast:', error);
    }
  }

  /**
   * Discover admin host (for employee clients)
   * @returns {Promise<Object|null>} Host information or null
   */
  async discoverAdminHost() {
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        if (bonjour) bonjour.destroy();
        resolve(null);
      }, 10000); // 10 second timeout

      try {
        const bonjour = new Bonjour();
        const serviceName = this.services.config.get('discovery.serviceName', 'carshowroom');
        
        const browser = bonjour.find({ type: 'http' });
        
        browser.on('up', (service) => {
          if (service.name === serviceName) {
            clearTimeout(timeout);
            bonjour.destroy();
            
            const host = {
              address: service.addresses[0] || service.host,
              port: service.port,
              name: service.name,
            };
            
            console.log('Admin host discovered:', host);
            resolve(host);
          }
        });
      } catch (error) {
        console.error('mDNS discovery error:', error);
        clearTimeout(timeout);
        resolve(null);
      }
    });
  }

  /**
   * Stop admin host server
   * @returns {Promise<void>}
   */
  async stopAdminHost() {
    if (!this.isRunning) {
      return;
    }

    // Stop mDNS
    if (this.bonjourService) {
      this.bonjourService.stop();
    }
    if (this.bonjour) {
      this.bonjour.destroy();
    }

    // Stop UDP
    if (this.udpServer) {
      this.udpServer.close();
    }

    // Stop HTTP(S) server
    if (this.httpsServer) {
      await new Promise((resolve) => {
        this.httpsServer.close(() => resolve());
      });
    }

    this.isRunning = false;
    console.log('Admin host server stopped');
  }

  /**
   * Get connected clients
   * @returns {Array<Object>} Array of connected clients
   */
  getConnectedClients() {
    return Array.from(this.connectedClients.entries()).map(([id, client]) => ({
      id,
      ...client,
    }));
  }

  /**
   * Disconnect client
   * @param {string} clientId - Client ID
   * @returns {boolean} True if disconnected
   */
  disconnectClient(clientId) {
    return this.connectedClients.delete(clientId);
  }
}

module.exports = NetworkService;

