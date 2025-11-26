# Operations Guide

## Deployment

### System Requirements

- **Operating System**: Windows 10 or later (64-bit)
- **RAM**: 4 GB minimum, 8 GB recommended
- **Disk Space**: 500 MB for application, additional space for database and backups
- **Network**: Local network connectivity for multi-machine setup
- **Firewall Ports**:
  - TCP 8443: Admin host REST API (HTTPS)
  - UDP 8444: Discovery broadcast

### Initial Deployment Steps

1. **Obtain the Portable Executable**

   Download or build `CarShowroom-1.0.0-portable.exe`

2. **Copy to All Machines**

   Copy the same executable to all 4 machines (1 Admin + 3 Employee)

3. **Admin Machine Setup**

   a. Run the executable
   b. On first run, select "Activate as Admin Host"
   c. Enter the admin activation credential (provided separately)
   d. Application will activate and may prompt for restart
   e. After restart, admin host server will be running

4. **Employee Machine Setup**

   a. Run the executable
   b. On first run, select "Connect to Admin Host"
   c. Click "Auto-Discover Admin Host" (recommended)
   d. Or manually enter: `<admin-ip>:8443`
   e. Once connected, login with employee credentials

5. **Verify Setup**

   - Admin machine: Check "Connected Clients" in network status
   - Employee machines: Verify cars list is visible
   - Create a test car on admin and verify it appears on employee machines

### Firewall Configuration

#### Windows Firewall (Admin Machine)

Allow inbound connections:

```powershell
# Allow HTTPS REST API
New-NetFirewallRule -DisplayName "CarShowroom API" -Direction Inbound -Protocol TCP -LocalPort 8443 -Action Allow

# Allow UDP discovery
New-NetFirewallRule -DisplayName "CarShowroom Discovery" -Direction Inbound -Protocol UDP -LocalPort 8444 -Action Allow
```

#### Employee Machines

Outbound connections should be allowed by default. If blocked, allow outbound TCP 8443.

### Network Troubleshooting

#### Manual IP Discovery

If auto-discovery fails, find admin machine IP:

```powershell
ipconfig
```

Look for "IPv4 Address" on the active network adapter (usually starts with 192.168.x.x or 10.x.x.x).

Use this IP with port: `192.168.1.100:8443`

#### Test Connectivity

From employee machine:

```powershell
Test-NetConnection -ComputerName <admin-ip> -Port 8443
```

Should show `TcpTestSucceeded : True`

#### Check Admin Host Status

On admin machine, in the application:
- Navigate to "Network Status"
- Verify "Admin Host: Running"
- Check "Connected Clients" count

## Backup Management

### Automatic Backups

Backups run automatically at end of working day:

- **Summer** (June 1 - Sep 30): 18:30
- **Winter** (Oct 1 - May 31): 16:30

Non-working day: Friday (no automatic backup)

### Manual Backup

1. Login as Admin
2. Navigate to "Backup & Sync"
3. Click "Run Backup & Push Now"
4. Wait for confirmation

### Backup Location

Default: `%APPDATA%\CarShowroom\backups\`

Full path example:
```
C:\Users\<username>\AppData\Roaming\CarShowroom\backups\
```

### Backup Files

Format: `<machine-id>_<timestamp>.db.gz`

Example: `a1b2c3d4-e5f6-7890-abcd-ef1234567890_2024-01-15T16-30-00.db.gz`

### Restore from Backup

1. Login as Admin
2. Navigate to "Backup & Sync"
3. Select backup from list
4. Click "Restore"
5. Application will restart automatically

**Warning**: Restoring a backup will overwrite the current database. A pre-restore backup is created automatically.

### Backup Cleanup

Backups are kept indefinitely by default. To clean up:

1. Navigate to backup directory
2. Delete old `.db.gz` files manually
3. Or use admin UI "Cleanup Old Backups" (keeps last 30)

## Remote Synchronization

### Configure Remote Endpoint

1. Login as Admin
2. Navigate to "Configuration"
3. Set "Remote Sync Endpoint": `https://your-server.com/api/sync`
4. Click "Test Connection"
5. Save configuration

### Sync Behavior

- After each successful backup, unsynced changes are pushed to remote
- Manual trigger: "Backup & Sync" → "Push Changes Now"
- If remote is unreachable, changes remain pending
- Changes are retried on next backup/manual trigger

### Sync Status

Check sync status in "Backup & Sync" tab:
- Last sync time
- Number of unsynced changes
- Recent errors (if any)

### Troubleshooting Sync

#### Remote Not Reachable

- Verify internet connectivity
- Check remote endpoint URL (must start with `https://`)
- Check remote server is running
- Verify firewall allows outbound HTTPS

#### Changes Not Syncing

- Check "Unsynced Changes" count
- Review "Recent Errors" for error messages
- Manually trigger sync to retry
- Check remote endpoint logs for errors

## User Management

### Creating Users

Max users: 5 (configurable)

1. Login as Admin
2. Navigate to "Users"
3. Click "Create User"
4. Enter username, password, and role
5. Save

### Creating Employees

Max employees: 4 (configurable)

1. Login as Admin
2. Navigate to "Employees"
3. Click "Create Employee"
4. Enter name, username, and password
5. Save

### Resetting Passwords

1. Login as Admin
2. Navigate to "Users" or "Employees"
3. Select user/employee
4. Click "Edit"
5. Enter new password
6. Save

### Deleting Users

Cannot delete the last admin user (safety measure).

1. Login as Admin
2. Navigate to "Users"
3. Select user
4. Click "Delete"
5. Confirm

## Database Maintenance

### Database Location

Default: `%APPDATA%\CarShowroom\data.db`

Full path example:
```
C:\Users\<username>\AppData\Roaming\CarShowroom\data.db
```

### Database Size

Monitor database size:
- Right-click `data.db` → Properties
- Typical size: 10-50 MB (depends on data volume)

### Vacuum Database (Optimize)

To reclaim space and optimize:

```sql
-- Use DB Browser for SQLite or similar tool
VACUUM;
```

This operation should be done during non-business hours.

### Change Log Cleanup

Old synced changes can be cleaned up:

1. Login as Admin
2. Navigate to "Backup & Sync"
3. Click "Cleanup Change Log"
4. Keeps last 30 days of synced changes

## Working Hours Configuration

### Editing Seasons

1. Login as Admin
2. Navigate to "Configuration" → "Working Hours"
3. Edit season dates and times
4. Save

Example:
```json
{
  "summer": {
    "start": { "month": 6, "day": 1 },
    "end": { "month": 9, "day": 30 },
    "hours": { "start": "09:00", "end": "18:30" }
  }
}
```

### Changing Working Days

Edit working days (if business requirements change):

```json
{
  "workingDays": ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
}
```

## Monitoring

### Health Checks

Periodically verify:

- [ ] Admin host is running (check network status)
- [ ] Employees can connect
- [ ] Cars list loads correctly
- [ ] Bills can be created
- [ ] Backups are being created
- [ ] Sync status is healthy

### Log Files

Application logs (future implementation):
- Location: `%APPDATA%\CarShowroom\logs\`
- Check for errors and warnings

### Disk Space

Monitor disk space on admin machine:
- Database growth
- Backup files accumulation
- PDF bills storage

Clean up old files as needed.

## Security Best Practices

1. **Admin Credential**: Keep activation credential secure
2. **User Passwords**: Enforce strong passwords
3. **Network**: Keep admin host on secure LAN
4. **Backups**: Store backup files securely
5. **Remote Sync**: Use HTTPS for remote endpoint
6. **Updates**: Apply application updates when available

## Disaster Recovery

### Scenario: Admin Machine Failure

1. Install application on new machine
2. Copy latest backup file to new machine
3. Run application, activate as admin
4. Restore from backup
5. Employees reconnect to new admin machine

### Scenario: Database Corruption

1. Stop application
2. Restore from latest backup
3. Restart application
4. Verify data integrity

### Scenario: Accidental Data Deletion

1. Restore from backup (before deletion)
2. Or check change_log table for deleted records
3. Manually re-insert if possible

## Scheduled Maintenance

### Weekly

- [ ] Check backup status
- [ ] Verify sync status
- [ ] Review connected clients

### Monthly

- [ ] Clean up old backups
- [ ] Review user accounts
- [ ] Check database size
- [ ] Test restore from backup (on test machine)

### Quarterly

- [ ] Update application (if new version available)
- [ ] Review working hours configuration
- [ ] Security audit (user passwords, network access)

## Support

### Common Issues

#### Application Won't Start

- Check Windows Event Viewer for errors
- Verify database file exists and is not corrupted
- Try running as Administrator

#### Slow Performance

- Check database size (vacuum if large)
- Check disk space
- Close other applications

#### Network Discovery Fails

- Check firewall settings
- Verify all machines on same subnet
- Use manual host entry

### Contacting Support

Provide:
- Application version
- Windows version
- Error messages or screenshots
- Steps to reproduce issue

## Appendix

### File Locations Reference

| Item | Path |
|------|------|
| Application | `<install-location>\CarShowroom.exe` |
| Database | `%APPDATA%\CarShowroom\data.db` |
| Backups | `%APPDATA%\CarShowroom\backups\` |
| Bills (PDFs) | `%APPDATA%\CarShowroom\bills\` |
| Configuration | `config\default.json` (embedded) |
| TLS Certificate | `%APPDATA%\CarShowroom\server.cert` |

### Port Reference

| Port | Protocol | Purpose |
|------|----------|---------|
| 8443 | TCP/HTTPS | Admin host REST API |
| 8444 | UDP | Discovery broadcast |

### Default Credentials

- **Admin Username**: `admin`
- **Admin Password**: `admin123` (change after first login)
- **Admin Activation Credential**: Provided separately

### Environment Variables

Optional environment variables:

- `NODE_ENV`: Set to `production` for production mode
- `CAR_SHOWROOM_DATA_DIR`: Override data directory

