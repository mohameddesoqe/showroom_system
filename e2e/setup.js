/**
 * E2E test setup
 * Configures environment for end-to-end tests
 */

// Set test environment
process.env.NODE_ENV = 'test';

// Increase timeout for E2E tests
jest.setTimeout(30000);

