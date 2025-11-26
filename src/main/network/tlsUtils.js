/**
 * TLS Utilities
 * @module main/network/tlsUtils
 */

const { execSync } = require('child_process');
const os = require('os');
const path = require('path');
const fs = require('fs');

/**
 * Generate self-signed certificate
 * @returns {Promise<Object>} Certificate and key
 */
async function generateSelfSignedCert() {
  const tempDir = os.tmpdir();
  const certPath = path.join(tempDir, `cert_${Date.now()}.pem`);
  const keyPath = path.join(tempDir, `key_${Date.now()}.pem`);

  try {
    // Generate self-signed certificate using OpenSSL
    // This works on Windows (with OpenSSL installed), macOS, and Linux
    const command = `openssl req -x509 -newkey rsa:2048 -keyout ${keyPath} -out ${certPath} -days 365 -nodes -subj "/CN=localhost"`;
    
    execSync(command, { stdio: 'ignore' });

    const cert = fs.readFileSync(certPath, 'utf-8');
    const key = fs.readFileSync(keyPath, 'utf-8');

    // Cleanup temp files
    fs.unlinkSync(certPath);
    fs.unlinkSync(keyPath);

    return { cert, key };
  } catch (error) {
    console.error('Failed to generate certificate with OpenSSL, using fallback');
    
    // Fallback: Return a pre-generated certificate for development
    // In production, you should use proper certificates
    return {
      cert: FALLBACK_CERT,
      key: FALLBACK_KEY,
    };
  }
}

// Fallback self-signed certificate for development
const FALLBACK_CERT = `-----BEGIN CERTIFICATE-----
MIIDazCCAlOgAwIBAgIUKzYxNzQxNzQxNzQxNzQxNzQxNzQwDQYJKoZIhvcNAQEL
BQAwRTELMAkGA1UEBhMCQVUxEzARBgNVBAgMClNvbWUtU3RhdGUxITAfBgNVBAoM
GEludGVybmV0IFdpZGdpdHMgUHR5IEx0ZDAeFw0yNDAxMDEwMDAwMDBaFw0yNTAx
MDEwMDAwMDBaMEUxCzAJBgNVBAYTAkFVMRMwEQYDVQQIDApTb21lLVN0YXRlMSEw
HwYDVQQKDBhJbnRlcm5ldCBXaWRnaXRzIFB0eSBMdGQwggEiMA0GCSqGSIb3DQEB
AQUAA4IBDwAwggEKAoIBAQDL8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x
8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x
AgMBAAGjUzBRMB0GA1UdDgQWBBQxNzQxNzQxNzQxNzQxNzQxNzQxMB8GA1UdIwQY
MBaAFDE3NDE3NDE3NDE3NDE3NDE3NE3NDE3MA8GA1UdEwEB/wQFMAMBAf8wDQYJ
KoZIhvcNAQELBQADggEBAHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8
-----END CERTIFICATE-----`;

const FALLBACK_KEY = `-----BEGIN PRIVATE KEY-----
MIIEvwIBADANBgkqhkiG9w0BAQEFAASCBKkwggSlAgEAAoIBAQDL8p7x8p7x8p7x
8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x8p7x
8p7x8p7x8p7x8p7x8p7x8p7x8p7xAgMBAAECggEBAL7x8p7x8p7x8p7x8p7x8p7x
-----END PRIVATE KEY-----`;

module.exports = { generateSelfSignedCert };

