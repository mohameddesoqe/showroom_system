/**
 * ChangeLogRepository Unit Tests
 */

const Database = require('better-sqlite3');
const { BaseRepository } = require('../../src/main/repositories/BaseRepository');
const { ChangeLogRepository } = require('../../src/main/repositories/ChangeLogRepository');
const { runMigrations } = require('../../src/main/database/migrations');

describe('ChangeLog and Transactional Writes', () => {
  let db;
  let testRepository;
  let changeLogRepository;
  const config = { limits: {} };

  beforeEach(async () => {
    db = new Database(':memory:');
    await runMigrations(db);
    testRepository = new BaseRepository(db, 'cars', config);
    changeLogRepository = new ChangeLogRepository(db, config);
  });

  afterEach(() => {
    db.close();
  });

  describe('Change Log Creation', () => {
    test('should create change_log entry on INSERT', () => {
      const carId = testRepository.create(
        {
          vin: 'TEST123',
          make: 'Toyota',
          model: 'Camry',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      const changes = changeLogRepository.findAll({ entity: 'cars', entity_id: carId });
      expect(changes.length).toBe(1);
      expect(changes[0].operation).toBe('INSERT');
      expect(changes[0].synced).toBe(0);
    });

    test('should create change_log entry on UPDATE', () => {
      const carId = testRepository.create(
        {
          vin: 'TEST123',
          make: 'Toyota',
          model: 'Camry',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      testRepository.update(carId, { status: 'sold' }, true);

      const changes = changeLogRepository.findAll({ entity: 'cars', entity_id: carId });
      expect(changes.length).toBe(2); // INSERT + UPDATE
      expect(changes[1].operation).toBe('UPDATE');
    });

    test('should create change_log entry on DELETE', () => {
      const carId = testRepository.create(
        {
          vin: 'TEST123',
          make: 'Toyota',
          model: 'Camry',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      testRepository.delete(carId, true);

      const changes = changeLogRepository.findAll({ entity: 'cars' });
      const deleteChange = changes.find((c) => c.operation === 'DELETE');
      expect(deleteChange).toBeDefined();
    });

    test('should have unique idempotency_key for each change', () => {
      testRepository.create(
        {
          vin: 'TEST1',
          make: 'Toyota',
          model: 'Camry',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      testRepository.create(
        {
          vin: 'TEST2',
          make: 'Honda',
          model: 'Accord',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      const changes = changeLogRepository.findAll();
      const keys = changes.map((c) => c.idempotency_key);
      const uniqueKeys = new Set(keys);

      expect(uniqueKeys.size).toBe(keys.length);
    });
  });

  describe('Sync Operations', () => {
    test('should get unsynced changes', () => {
      testRepository.create(
        {
          vin: 'TEST123',
          make: 'Toyota',
          model: 'Camry',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      const unsyncedChanges = changeLogRepository.getUnsyncedChanges();
      expect(unsyncedChanges.length).toBe(1);
      expect(unsyncedChanges[0].synced).toBe(false);
    });

    test('should mark changes as synced', () => {
      const carId = testRepository.create(
        {
          vin: 'TEST123',
          make: 'Toyota',
          model: 'Camry',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      const changes = changeLogRepository.findAll({ entity_id: carId });
      const changeIds = changes.map((c) => c.id);

      changeLogRepository.markAsSynced(changeIds);

      const unsyncedChanges = changeLogRepository.getUnsyncedChanges();
      expect(unsyncedChanges.length).toBe(0);
    });

    test('should get sync statistics', () => {
      testRepository.create(
        {
          vin: 'TEST1',
          make: 'Toyota',
          model: 'Camry',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      testRepository.create(
        {
          vin: 'TEST2',
          make: 'Honda',
          model: 'Accord',
          year: 2024,
          status: 'available',
          attributes: '{}',
        },
        true
      );

      const stats = changeLogRepository.getSyncStats();
      expect(stats.total).toBe(2);
      expect(stats.pending).toBe(2);
      expect(stats.synced).toBe(0);
    });
  });
});

