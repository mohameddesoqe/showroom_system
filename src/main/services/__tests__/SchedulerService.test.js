/**
 * SchedulerService Unit Tests
 * Tests end-of-day detection logic with seasonal working hours
 */

const SchedulerService = require('../SchedulerService');

describe('SchedulerService', () => {
  let mockServices;
  let scheduler;

  beforeEach(() => {
    mockServices = {
      config: {
        get: jest.fn((key) => {
          if (key === 'workingHours') {
            return {
              workingDays: ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday'],
              nonWorkingDays: ['friday'],
              seasons: {
                summer: {
                  start: { month: 6, day: 1 },
                  end: { month: 9, day: 30 },
                  hours: { start: '09:00', end: '18:30' },
                },
                winter: {
                  start: { month: 10, day: 1 },
                  end: { month: 5, day: 31 },
                  hours: { start: '09:00', end: '16:30' },
                },
              },
            };
          }
          return null;
        }),
      },
      repositories: {
        appStateRepository: {
          isAdminHost: jest.fn(() => true),
        },
      },
      backup: {
        createBackup: jest.fn(async () => ({ success: true })),
      },
      sync: {
        pushChanges: jest.fn(async () => ({ success: true })),
      },
    };

    scheduler = new SchedulerService(mockServices);
  });

  describe('isEndOfWorkingDay', () => {
    it('should return true at end of summer working day (18:30)', () => {
      // August 15, 2024 at 18:30 (Thursday, summer)
      const testDate = new Date('2024-08-15T18:30:00');
      const result = scheduler.isEndOfWorkingDay(testDate);
      expect(result).toBe(true);
    });

    it('should return true at end of winter working day (16:30)', () => {
      // January 15, 2024 at 16:30 (Monday, winter)
      const testDate = new Date('2024-01-15T16:30:00');
      const result = scheduler.isEndOfWorkingDay(testDate);
      expect(result).toBe(true);
    });

    it('should return false on non-working day (Friday)', () => {
      // August 16, 2024 at 18:30 (Friday)
      const testDate = new Date('2024-08-16T18:30:00');
      const result = scheduler.isEndOfWorkingDay(testDate);
      expect(result).toBe(false);
    });

    it('should return false before end of working day', () => {
      // August 15, 2024 at 15:00 (Thursday, summer)
      const testDate = new Date('2024-08-15T15:00:00');
      const result = scheduler.isEndOfWorkingDay(testDate);
      expect(result).toBe(false);
    });

    it('should return false after end of working day', () => {
      // August 15, 2024 at 19:00 (Thursday, summer)
      const testDate = new Date('2024-08-15T19:00:00');
      const result = scheduler.isEndOfWorkingDay(testDate);
      expect(result).toBe(false);
    });
  });

  describe('getCurrentSeason', () => {
    it('should return summer for dates in summer range', () => {
      const testDate = new Date('2024-07-15'); // July 15
      const season = scheduler.getCurrentSeason(testDate);
      expect(season).toBe('summer');
    });

    it('should return winter for dates in winter range', () => {
      const testDate = new Date('2024-02-15'); // February 15
      const season = scheduler.getCurrentSeason(testDate);
      expect(season).toBe('winter');
    });

    it('should handle season start boundary', () => {
      const testDate = new Date('2024-06-01'); // June 1 (summer start)
      const season = scheduler.getCurrentSeason(testDate);
      expect(season).toBe('summer');
    });

    it('should handle season end boundary', () => {
      const testDate = new Date('2024-09-30'); // September 30 (summer end)
      const season = scheduler.getCurrentSeason(testDate);
      expect(season).toBe('summer');
    });
  });

  describe('isDateInRange', () => {
    it('should correctly identify dates in normal range', () => {
      // June to September (summer)
      const result = scheduler.isDateInRange(7, 15, { month: 6, day: 1 }, { month: 9, day: 30 });
      expect(result).toBe(true);
    });

    it('should correctly identify dates outside normal range', () => {
      const result = scheduler.isDateInRange(11, 1, { month: 6, day: 1 }, { month: 9, day: 30 });
      expect(result).toBe(false);
    });

    it('should handle wrapped range (winter: Oct to May)', () => {
      // January should be in winter range
      const result = scheduler.isDateInRange(1, 15, { month: 10, day: 1 }, { month: 5, day: 31 });
      expect(result).toBe(true);
    });

    it('should handle wrapped range boundary', () => {
      // October 1 (winter start)
      const result = scheduler.isDateInRange(10, 1, { month: 10, day: 1 }, { month: 5, day: 31 });
      expect(result).toBe(true);
    });
  });

  describe('triggerManualBackupAndSync', () => {
    it('should trigger backup and sync successfully', async () => {
      const result = await scheduler.triggerManualBackupAndSync();

      expect(result.success).toBe(true);
      expect(mockServices.backup.createBackup).toHaveBeenCalledWith({ manual: true });
      expect(mockServices.sync.pushChanges).toHaveBeenCalled();
    });

    it('should handle backup failure', async () => {
      mockServices.backup.createBackup.mockResolvedValue({ success: false, error: 'Backup failed' });

      const result = await scheduler.triggerManualBackupAndSync();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Backup failed');
      expect(mockServices.sync.pushChanges).not.toHaveBeenCalled();
    });
  });
});

