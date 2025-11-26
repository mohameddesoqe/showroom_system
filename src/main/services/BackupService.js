/**
 * Backup Service
 * Manages database backups with compression
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { promisify } = require('util');

const pipeline = promisify(require('stream').pipeline);

/**
 * BackupService class
 * Handles automated and manual database backups
 */
class BackupService {
  /**
   * Creates a BackupService instance
   * @param {Object} services - Application services
   * @param {string} appDataPath - Path to app data directory
   */
  constructor(services, appDataPath) {
    this.services = services;
    this.appDataPath = appDataPath;
    this.backupPath = path.join(
      appDataPath,
      services.config.get('backup.directory', 'backups')
    );
    
    // Ensure backup directory exists
    if (!fs.existsSync(this.backupPath)) {
      fs.mkdirSync(this.backupPath, { recursive: true });
    }
  }

  /**
   * Create a backup
   * @param {Object} options - Backup options
   * @returns {Promise<Object>} Backup result
   */
  async createBackup(options = {}) {
    const { manual = false } = options;
    
    try {
      console.log(`Creating ${manual ? 'manual' : 'automatic'} backup...`);
      
      const machineId = this.services.repositories.appStateRepository.getMachineId() || 'unknown';
      const timestamp = new Date().toISOString().replace(/:/g, '-').replace(/\..+/, '');
      const compressionEnabled = this.services.config.get('backup.compressionEnabled', true);
      
      // Backup filename: machineId_timestamp.db[.gz]
      const filename = compressionEnabled
        ? `${machineId}_${timestamp}.db.gz`
        : `${machineId}_${timestamp}.db`;
      
      const backupFilePath = path.join(this.backupPath, filename);
      const dbPath = this.services.database.dbPath;
      
      // Perform backup
      if (compressionEnabled) {
        await this.compressedBackup(dbPath, backupFilePath);
      } else {
        await this.simpleBackup(dbPath, backupFilePath);
      }
      
      // Get file size
      const stats = fs.statSync(backupFilePath);
      const fileSize = stats.size;
      
      // Record backup in database
      const backupRecord = this.services.repositories.backupRepository.createBackup({
        filepath: backupFilePath,
        size: fileSize,
        status: 'success',
        machine_id: machineId,
      });
      
      console.log(`Backup created successfully: ${filename} (${this.formatFileSize(fileSize)})`);
      
      return {
        success: true,
        backup: backupRecord,
        filepath: backupFilePath,
        size: fileSize,
      };
    } catch (error) {
      console.error('Backup creation failed:', error);
      
      // Try to record failed backup
      try {
        const machineId = this.services.repositories.appStateRepository.getMachineId() || 'unknown';
        this.services.repositories.backupRepository.createBackup({
          filepath: 'backup_failed',
          size: 0,
          status: 'failed',
          machine_id: machineId,
        });
      } catch (recordError) {
        console.error('Failed to record backup failure:', recordError);
      }
      
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Simple file copy backup
   * @param {string} sourcePath - Source database path
   * @param {string} destPath - Destination backup path
   * @returns {Promise<void>}
   */
  async simpleBackup(sourcePath, destPath) {
    return new Promise((resolve, reject) => {
      const readStream = fs.createReadStream(sourcePath);
      const writeStream = fs.createWriteStream(destPath);
      
      readStream.on('error', reject);
      writeStream.on('error', reject);
      writeStream.on('finish', resolve);
      
      readStream.pipe(writeStream);
    });
  }

  /**
   * Compressed backup with gzip
   * @param {string} sourcePath - Source database path
   * @param {string} destPath - Destination backup path
   * @returns {Promise<void>}
   */
  async compressedBackup(sourcePath, destPath) {
    const readStream = fs.createReadStream(sourcePath);
    const gzip = zlib.createGzip({ level: 9 }); // Maximum compression
    const writeStream = fs.createWriteStream(destPath);
    
    await pipeline(readStream, gzip, writeStream);
  }

  /**
   * Restore from backup
   * @param {string} backupPath - Path to backup file
   * @returns {Promise<Object>} Restore result
   */
  async restoreBackup(backupPath) {
    try {
      if (!fs.existsSync(backupPath)) {
        throw new Error('Backup file not found');
      }
      
      console.log(`Restoring backup from: ${backupPath}`);
      
      const dbPath = this.services.database.dbPath;
      const isCompressed = backupPath.endsWith('.gz');
      
      // Close current database connection
      this.services.database.close();
      
      // Create backup of current database
      const currentBackupPath = `${dbPath}.before-restore`;
      if (fs.existsSync(dbPath)) {
        fs.copyFileSync(dbPath, currentBackupPath);
      }
      
      // Restore backup
      if (isCompressed) {
        await this.decompressBackup(backupPath, dbPath);
      } else {
        fs.copyFileSync(backupPath, dbPath);
      }
      
      // Reinitialize database
      await this.services.database.initialize();
      
      console.log('Backup restored successfully');
      
      return {
        success: true,
        message: 'Backup restored successfully. Application will restart.',
      };
    } catch (error) {
      console.error('Backup restore failed:', error);
      
      // Try to restore from pre-restore backup
      const dbPath = this.services.database.dbPath;
      const currentBackupPath = `${dbPath}.before-restore`;
      if (fs.existsSync(currentBackupPath)) {
        fs.copyFileSync(currentBackupPath, dbPath);
        await this.services.database.initialize();
      }
      
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Decompress a backup file
   * @param {string} sourcePath - Compressed backup path
   * @param {string} destPath - Destination database path
   * @returns {Promise<void>}
   */
  async decompressBackup(sourcePath, destPath) {
    const readStream = fs.createReadStream(sourcePath);
    const gunzip = zlib.createGunzip();
    const writeStream = fs.createWriteStream(destPath);
    
    await pipeline(readStream, gunzip, writeStream);
  }

  /**
   * Get list of backups
   * @returns {Array<Object>} Array of backup records
   */
  getBackups() {
    return this.services.repositories.backupRepository.getAllBackups();
  }

  /**
   * Get latest backup
   * @returns {Object|null} Latest backup record
   */
  getLatestBackup() {
    return this.services.repositories.backupRepository.getLatestBackup();
  }

  /**
   * Clean up old backups (keep last N)
   * @param {number} keepCount - Number of backups to keep
   * @returns {number} Number of backups deleted
   */
  cleanupOldBackups(keepCount = 30) {
    const backups = this.getBackups();
    
    if (backups.length <= keepCount) {
      return 0;
    }
    
    // Delete old backup files and records
    let deleted = 0;
    const toDelete = backups.slice(keepCount);
    
    toDelete.forEach((backup) => {
      try {
        if (fs.existsSync(backup.filepath)) {
          fs.unlinkSync(backup.filepath);
        }
        deleted++;
      } catch (error) {
        console.error(`Failed to delete backup file: ${backup.filepath}`, error);
      }
    });
    
    // Clean up database records
    this.services.repositories.backupRepository.cleanup(keepCount);
    
    console.log(`Cleaned up ${deleted} old backups`);
    return deleted;
  }

  /**
   * Format file size in human-readable format
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }
}

module.exports = BackupService;
