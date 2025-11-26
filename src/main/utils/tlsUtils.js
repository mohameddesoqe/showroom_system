/**
 * TLS Utilities
 * Generates self-signed certificates for secure LAN communication
 */

const crypto = require('crypto');
const forge = require('node-forge');

/**
 * Generate a self-signed certificate for TLS
 * @param {Object} options - Certificate options
 * @returns {Object} Certificate and private key
 */
function generateSelfSignedCertificate(options = {}) {
  const {
    commonName = 'CarShowroom Admin Host',
    organization = 'CarShowroom',
    validityDays = 365,
  } = options;

  // Generate RSA key pair
  const keys = forge.pki.rsa.generateKeyPair(2048);

  // Create certificate
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01' + crypto.randomBytes(19).toString('hex');

  // Set validity period
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setDate(cert.validity.notBefore.getDate() + validityDays);

  // Set subject and issuer (self-signed)
  const attrs = [
    { name: 'commonName', value: commonName },
    { name: 'organizationName', value: organization },
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);

  // Set extensions
  cert.setExtensions([
    {
      name: 'basicConstraints',
      cA: true,
    },
    {
      name: 'keyUsage',
      keyCertSign: true,
      digitalSignature: true,
      nonRepudiation: true,
      keyEncipherment: true,
      dataEncipherment: true,
    },
    {
      name: 'extKeyUsage',
      serverAuth: true,
      clientAuth: true,
    },
    {
      name: 'subjectAltName',
      altNames: [
        { type: 2, value: 'localhost' },
        { type: 7, ip: '127.0.0.1' },
        { type: 7, ip: '::1' },
      ],
    },
  ]);

  // Sign certificate
  cert.sign(keys.privateKey, forge.md.sha256.create());

  // Convert to PEM format
  const certPem = forge.pki.certificateToPem(cert);
  const keyPem = forge.pki.privateKeyToPem(keys.privateKey);

  return {
    certificate: certPem,
    privateKey: keyPem,
  };
}

/**
 * Save certificate and key to files
 * @param {Object} certData - Certificate data
 * @param {string} certPath - Path to save certificate
 * @param {string} keyPath - Path to save private key
 * @returns {void}
 */
function saveCertificate(certData, certPath, keyPath) {
  const fs = require('fs');
  fs.writeFileSync(certPath, certData.certificate, 'utf8');
  fs.writeFileSync(keyPath, certData.privateKey, 'utf8');
}

/**
 * Load certificate and key from files
 * @param {string} certPath - Path to certificate file
 * @param {string} keyPath - Path to private key file
 * @returns {Object} Certificate and private key
 */
function loadCertificate(certPath, keyPath) {
  const fs = require('fs');
  
  if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
    return null;
  }

  return {
    certificate: fs.readFileSync(certPath, 'utf8'),
    privateKey: fs.readFileSync(keyPath, 'utf8'),
  };
}

module.exports = {
  generateSelfSignedCertificate,
  saveCertificate,
  loadCertificate,
};

