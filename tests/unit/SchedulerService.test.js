/**
 * SchedulerService Unit Tests
 */

const { SchedulerService } = require('../../src/main/services/SchedulerService');

describe('SchedulerService', () => {
  let schedulerService;
  let mockConfig;
  let mockBackupService;
  let mockSyncService;
  let mockNetworkManager;

  beforeEach(() => {
    mockConfig = {
      workingDays: ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday'],
      seasons: [
        {
          name: 'summer',
          startMonth: 6,
          startDay: 1,
          endMonth: 9,
          endDay: 30,
          workingHours: { start: '09:00', end: '18:30' },
        },
        {
          name: 'winter',
          startMonth: 10,
          startDay: 1,
          endMonth: 5,
          endDay: 31,
          workingHours: { start: '09:00', end: '16:30' },
        },
      ],
      scheduler: {
        checkInterval: '* * * * *',
      },
    };

    mockBackupService = {
      createBackup: jest.fn().mockResolvedValue({ id: 'backup-1' }),
    };

    mockSyncService = {
      pushChanges: jest.fn().mockResolvedValue({ success: true, synced: 0 }),
    };

    mockNetworkManager = {
      isHost: jest.fn().mockReturnValue(true),
      getMachineId: jest.fn().mockReturnValue('machine-123'),
    };

    schedulerService = new SchedulerService(
      mockConfig,
      mockBackupService,
      mockSyncService,
      mockNetworkManager
    );
  });

  describe('Season Detection', () => {
    test('should detect summer season correctly', () => {
      // July 15
      const date = new Date(2024, 6, 15);
      const season = schedulerService._getCurrentSeason(date);

      expect(season).toBeDefined();
      expect(season.name).toBe('summer');
      expect(season.workingHours.end).toBe('18:30');
    });

    test('should detect winter season correctly', () => {
      // December 15
      const date = new Date(2024, 11, 15);
      const season = schedulerService._getCurrentSeason(date);

      expect(season).toBeDefined();
      expect(season.name).toBe('winter');
      expect(season.workingHours.end).toBe('16:30');
    });

    test('should handle season that wraps around year end', () => {
      // January is part of winter (Oct 1 - May 31)
      const date = new Date(2024, 0, 15);
      const season = schedulerService._getCurrentSeason(date);

      expect(season).toBeDefined();
      expect(season.name).toBe('winter');
    });
  });

  describe('End of Day Detection', () => {
    test('should detect end of day during working hours', () => {
      // Summer: Wednesday, July 15, 2024 at 18:30
      const date = new Date(2024, 6, 15, 18, 30);
      const isEndOfDay = schedulerService._isEndOfDay(date);

      expect(isEndOfDay).toBe(true);
    });

    test('should not detect end of day on non-working day (Friday)', () => {
      // Friday, July 19, 2024 at 18:30
      const date = new Date(2024, 6, 19, 18, 30);
      const isEndOfDay = schedulerService._isEndOfDay(date);

      expect(isEndOfDay).toBe(false);
    });

    test('should not detect end of day at wrong time', () => {
      // Summer: Wednesday, July 15, 2024 at 12:00 (noon)
      const date = new Date(2024, 6, 15, 12, 0);
      const isEndOfDay = schedulerService._isEndOfDay(date);

      expect(isEndOfDay).toBe(false);
    });

    test('should use different end time for winter', () => {
      // Winter: Wednesday, December 15, 2024 at 16:30
      const date = new Date(2024, 11, 15, 16, 30);
      const isEndOfDay = schedulerService._isEndOfDay(date);

      expect(isEndOfDay).toBe(true);
    });
  });

  describe('Manual Backup Trigger', () => {
    test('should trigger manual backup and sync', async () => {
      const result = await schedulerService.triggerManualBackup();

      expect(result.success).toBe(true);
      expect(mockBackupService.createBackup).toHaveBeenCalledWith('machine-123');
      expect(mockSyncService.pushChanges).toHaveBeenCalled();
    });

    test('should fail if not running as host', async () => {
      mockNetworkManager.isHost.mockReturnValue(false);

      await expect(schedulerService.triggerManualBackup()).rejects.toThrow(
        'Manual backup can only be triggered on Admin Host'
      );
    });
  });
});

