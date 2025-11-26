/**
 * ChangeLogRepository Unit Tests
 * Tests change log creation and synchronization tracking
 */

const Database = require('better-sqlite3');
const ChangeLogRepository = require('../ChangeLogRepository');

describe('ChangeLogRepository', () => {
  let db;
  let changeLogRepo;

  beforeEach(() => {
    db = new Database(':memory:');
    
    db.exec(`
      CREATE TABLE change_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        operation TEXT NOT NULL CHECK(operation IN ('create', 'update', 'delete')),
        payload TEXT NOT NULL,
        timestamp TEXT NOT NULL DEFAULT (datetime('now')),
        synced INTEGER NOT NULL DEFAULT 0,
        idempotency_key TEXT NOT NULL UNIQUE
      );
    `);

    changeLogRepo = new ChangeLogRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('logChange', () => {
    it('should create a change log entry', () => {
      const payload = { id: 1, name: 'Test Car', vin: 'ABC123' };
      const entry = changeLogRepo.logChange('cars', 1, 'create', payload);

      expect(entry).toBeDefined();
      expect(entry.entity).toBe('cars');
      expect(entry.entity_id).toBe(1);
      expect(entry.operation).toBe('create');
      expect(entry.synced).toBe(0);
      expect(entry.idempotency_key).toBeDefined();
    });

    it('should store payload as JSON', () => {
      const payload = { id: 1, name: 'Test Car', attributes: { color: 'red' } };
      const entry = changeLogRepo.logChange('cars', 1, 'create', payload);

      const retrieved = changeLogRepo.findById(entry.id);
      const parsedPayload = JSON.parse(retrieved.payload);
      
      expect(parsedPayload.name).toBe('Test Car');
      expect(parsedPayload.attributes.color).toBe('red');
    });

    it('should generate unique idempotency keys', () => {
      const entry1 = changeLogRepo.logChange('cars', 1, 'create', { id: 1 });
      const entry2 = changeLogRepo.logChange('cars', 2, 'create', { id: 2 });

      expect(entry1.idempotency_key).not.toBe(entry2.idempotency_key);
    });
  });

  describe('getUnsyncedChanges', () => {
    it('should return only unsynced changes', () => {
      changeLogRepo.logChange('cars', 1, 'create', { id: 1 });
      changeLogRepo.logChange('cars', 2, 'create', { id: 2 });
      const entry3 = changeLogRepo.logChange('cars', 3, 'create', { id: 3 });

      // Mark entry3 as synced
      changeLogRepo.markAsSynced([entry3.id]);

      const unsynced = changeLogRepo.getUnsyncedChanges();
      expect(unsynced.length).toBe(2);
      expect(unsynced.every((e) => e.synced === 0)).toBe(true);
    });

    it('should respect limit parameter', () => {
      for (let i = 1; i <= 10; i++) {
        changeLogRepo.logChange('cars', i, 'create', { id: i });
      }

      const unsynced = changeLogRepo.getUnsyncedChanges(5);
      expect(unsynced.length).toBe(5);
    });
  });

  describe('markAsSynced', () => {
    it('should mark changes as synced', () => {
      const entry1 = changeLogRepo.logChange('cars', 1, 'create', { id: 1 });
      const entry2 = changeLogRepo.logChange('cars', 2, 'create', { id: 2 });

      changeLogRepo.markAsSynced([entry1.id, entry2.id]);

      const updated1 = changeLogRepo.findById(entry1.id);
      const updated2 = changeLogRepo.findById(entry2.id);

      expect(updated1.synced).toBe(1);
      expect(updated2.synced).toBe(1);
    });

    it('should return number of updated records', () => {
      const entry1 = changeLogRepo.logChange('cars', 1, 'create', { id: 1 });
      const entry2 = changeLogRepo.logChange('cars', 2, 'create', { id: 2 });

      const count = changeLogRepo.markAsSynced([entry1.id, entry2.id]);
      expect(count).toBe(2);
    });
  });

  describe('getChangesByEntity', () => {
    it('should return changes for specific entity', () => {
      changeLogRepo.logChange('cars', 1, 'create', { id: 1 });
      changeLogRepo.logChange('cars', 1, 'update', { id: 1, name: 'Updated' });
      changeLogRepo.logChange('cars', 2, 'create', { id: 2 });

      const changes = changeLogRepo.getChangesByEntity('cars', 1);
      expect(changes.length).toBe(2);
      expect(changes.every((c) => c.entity === 'cars' && c.entity_id === 1)).toBe(true);
    });
  });

  describe('cleanup', () => {
    it('should delete old synced changes', () => {
      // Create old synced changes
      const entry1 = changeLogRepo.logChange('cars', 1, 'create', { id: 1 });
      changeLogRepo.markAsSynced([entry1.id]);

      // Update timestamp to 60 days ago
      db.prepare(`UPDATE change_log SET timestamp = datetime('now', '-60 days') WHERE id = ?`).run(entry1.id);

      // Create recent change
      changeLogRepo.logChange('cars', 2, 'create', { id: 2 });

      // Cleanup changes older than 30 days
      const deleted = changeLogRepo.cleanup(30);

      expect(deleted).toBe(1);
      expect(changeLogRepo.findById(entry1.id)).toBeNull();
    });

    it('should not delete unsynced changes', () => {
      const entry = changeLogRepo.logChange('cars', 1, 'create', { id: 1 });
      
      // Update timestamp to 60 days ago
      db.prepare(`UPDATE change_log SET timestamp = datetime('now', '-60 days') WHERE id = ?`).run(entry.id);

      const deleted = changeLogRepo.cleanup(30);

      expect(deleted).toBe(0);
      expect(changeLogRepo.findById(entry.id)).toBeDefined();
    });
  });
});

