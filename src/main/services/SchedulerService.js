/**
 * Scheduler Service
 * Manages scheduled tasks (backup, sync, etc.)
 */

const cron = require('node-cron');

/**
 * SchedulerService class
 * Handles cron-based scheduling and end-of-day detection
 */
class SchedulerService {
  /**
   * Creates a SchedulerService instance
   * @param {Object} services - Application services
   */
  constructor(services) {
    this.services = services;
    this.tasks = [];
    this.isRunning = false;
    this.lastCheckDate = null;
    this.endOfDayTriggered = false;
  }

  /**
   * Start scheduler
   * @returns {void}
   */
  start() {
    if (this.isRunning) {
      console.log('Scheduler already running');
      return;
    }

    // Only run scheduler on admin host
    if (!this.services.repositories.appStateRepository.isAdminHost()) {
      console.log('Not admin host, scheduler not started');
      return;
    }

    // Run every minute to check for end-of-day
    const task = cron.schedule('* * * * *', async () => {
      await this.checkEndOfDay();
    });

    this.tasks.push(task);
    this.isRunning = true;
    console.log('Scheduler started');
  }

  /**
   * Stop scheduler
   * @returns {void}
   */
  stop() {
    this.tasks.forEach((task) => task.stop());
    this.tasks = [];
    this.isRunning = false;
    console.log('Scheduler stopped');
  }

  /**
   * Check if it's end of working day and trigger backup+sync
   * @returns {Promise<void>}
   */
  async checkEndOfDay() {
    try {
      const now = new Date();
      const currentDate = now.toISOString().split('T')[0];
      
      // Reset trigger flag for new day
      if (this.lastCheckDate !== currentDate) {
        this.endOfDayTriggered = false;
        this.lastCheckDate = currentDate;
      }
      
      // Skip if already triggered today
      if (this.endOfDayTriggered) {
        return;
      }
      
      // Check if we're at end of working day
      if (this.isEndOfWorkingDay(now)) {
        console.log('End of working day detected, starting backup and sync...');
        this.endOfDayTriggered = true;
        
        // Run backup
        const backupResult = await this.services.backup.createBackup({ manual: false });
        
        if (backupResult.success) {
          console.log('Backup completed successfully');
          
          // Run sync (push changes to remote)
          const syncResult = await this.services.sync.pushChanges();
          
          if (syncResult.success) {
            console.log('Sync completed successfully');
          } else {
            console.error('Sync failed:', syncResult.error);
          }
        } else {
          console.error('Backup failed:', backupResult.error);
        }
      }
    } catch (error) {
      console.error('Error in end-of-day check:', error);
    }
  }

  /**
   * Check if current time is end of working day
   * @param {Date} now - Current date/time
   * @returns {boolean} True if end of working day
   */
  isEndOfWorkingDay(now) {
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const currentDay = dayNames[now.getDay()];
    
    const workingHours = this.services.config.get('workingHours');
    const workingDays = workingHours.workingDays || [];
    
    // Check if today is a working day
    if (!workingDays.includes(currentDay)) {
      return false;
    }
    
    // Determine current season
    const season = this.getCurrentSeason(now);
    const seasonHours = workingHours.seasons[season];
    
    if (!seasonHours) {
      console.warn(`No working hours defined for season: ${season}`);
      return false;
    }
    
    // Parse end time
    const [endHour, endMinute] = seasonHours.hours.end.split(':').map(Number);
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Check if we're within 1 minute of end time
    const currentTotalMinutes = currentHour * 60 + currentMinute;
    const endTotalMinutes = endHour * 60 + endMinute;
    
    return currentTotalMinutes === endTotalMinutes;
  }

  /**
   * Determine current season based on date
   * @param {Date} date - Date to check
   * @returns {string} Season name ('summer' or 'winter')
   */
  getCurrentSeason(date) {
    const workingHours = this.services.config.get('workingHours');
    const seasons = workingHours.seasons;
    
    const month = date.getMonth() + 1; // 1-12
    const day = date.getDate();
    
    // Check summer season
    const summer = seasons.summer;
    if (this.isDateInRange(month, day, summer.start, summer.end)) {
      return 'summer';
    }
    
    // Default to winter
    return 'winter';
  }

  /**
   * Check if date is in range
   * @param {number} month - Month (1-12)
   * @param {number} day - Day of month
   * @param {Object} start - Start date {month, day}
   * @param {Object} end - End date {month, day}
   * @returns {boolean} True if in range
   */
  isDateInRange(month, day, start, end) {
    const current = month * 100 + day;
    const startVal = start.month * 100 + start.day;
    const endVal = end.month * 100 + end.day;
    
    if (startVal <= endVal) {
      return current >= startVal && current <= endVal;
    } else {
      // Range wraps around year end
      return current >= startVal || current <= endVal;
    }
  }

  /**
   * Manually trigger end-of-day backup and sync
   * @returns {Promise<Object>} Result
   */
  async triggerManualBackupAndSync() {
    try {
      console.log('Manual backup and sync triggered');
      
      const backupResult = await this.services.backup.createBackup({ manual: true });
      
      if (backupResult.success) {
        const syncResult = await this.services.sync.pushChanges();
        
        return {
          success: true,
          backup: backupResult,
          sync: syncResult,
        };
      } else {
        return {
          success: false,
          error: 'Backup failed',
          backup: backupResult,
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

module.exports = SchedulerService;
