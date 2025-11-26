# Deployment Checklist

## Pre-Deployment

### Build Preparation

- [ ] Version number updated in `package.json`
- [ ] All tests passing (`npm test`)
- [ ] Linter checks passing (`npm run lint`)
- [ ] Code formatted (`npm run format`)
- [ ] Application icon added to `build/icon.ico`
- [ ] Documentation reviewed and updated
- [ ] CHANGELOG.md updated with release notes

### Build Verification

- [ ] Portable executable built (`npm run build:portable`)
- [ ] Executable file exists in `dist/` directory
- [ ] File size reasonable (~150-200 MB)
- [ ] Build artifacts match expected structure

### Pre-Deployment Testing

- [ ] Test on clean Windows VM (no development dependencies)
- [ ] Verify admin activation works
- [ ] Verify employee discovery works
- [ ] Test all CRUD operations
- [ ] Test backup creation
- [ ] Test PDF generation
- [ ] Verify network connectivity between machines

## Deployment to Customer Site

### Phase 1: Admin Machine Setup

**Machine:** Admin workstation (1 machine)

- [ ] Copy `CarShowroom-1.0.0-portable.exe` to admin machine
- [ ] Place in permanent location (e.g., `C:\CarShowroom\`)
- [ ] Create desktop shortcut (optional)

**First Run:**

- [ ] Launch executable
- [ ] Verify first-run screen appears
- [ ] Select "Activate as Admin Host"
- [ ] Enter admin activation credential: `CarShowroom@Admin2024!`
- [ ] Click "Activate"
- [ ] Wait for confirmation message
- [ ] Application may restart automatically
- [ ] Verify "Admin Dashboard" appears after restart

**Verify Admin Host:**

- [ ] Navigate to "Network Status" tab
- [ ] Verify "Admin Host: Running"
- [ ] Verify "Server Status: Active"
- [ ] Verify "Port: 8443"
- [ ] Note the machine IP address for reference

**Configure Firewall:**

```powershell
# Run as Administrator
New-NetFirewallRule -DisplayName "CarShowroom API" -Direction Inbound -Protocol TCP -LocalPort 8443 -Action Allow
New-NetFirewallRule -DisplayName "CarShowroom Discovery" -Direction Inbound -Protocol UDP -LocalPort 8444 -Action Allow
```

- [ ] Firewall rules added
- [ ] Test connectivity (ping from employee machine)

### Phase 2: Employee Machines Setup

**Machines:** Employee workstations (3 machines)

**For each employee machine:**

- [ ] Copy `CarShowroom-1.0.0-portable.exe`
- [ ] Place in permanent location
- [ ] Create desktop shortcut (optional)

**First Run (Machine 1):**

- [ ] Launch executable
- [ ] Select "Connect to Admin Host"
- [ ] Click "Auto-Discover Admin Host"
- [ ] Wait for discovery (5-10 seconds)
- [ ] If discovered: Connection established automatically
- [ ] If not discovered: Enter manual IP: `<admin-ip>:8443`
- [ ] Click "Connect"
- [ ] Verify "Connected to Admin Host" message
- [ ] Application may restart

**Repeat for Machines 2 & 3:**

- [ ] Machine 2: Auto-discover or manual connect
- [ ] Machine 3: Auto-discover or manual connect

### Phase 3: User Account Setup

**On Admin Machine:**

1. Login with default admin account:
   - Username: `admin`
   - Password: `admin123`

2. **Change admin password:**
   - [ ] Navigate to "Users"
   - [ ] Select "admin" user
   - [ ] Click "Edit"
   - [ ] Enter new strong password
   - [ ] Save

3. **Create employee accounts (4 employees):**
   - [ ] Navigate to "Employees"
   - [ ] Click "Create Employee"
   - [ ] For each employee:
     - Name: `<employee-name>`
     - Username: `<employee-username>`
     - Password: `<temporary-password>`
   - [ ] Record employee credentials securely

4. **Create additional users (if needed):**
   - [ ] Navigate to "Users"
   - [ ] Create users as needed (max 5 total)

### Phase 4: Employee Login & Verification

**On Each Employee Machine:**

- [ ] Login with employee credentials
- [ ] Verify "Employee Dashboard" appears
- [ ] Verify cars list loads (should be empty initially)
- [ ] Test navigation between pages
- [ ] Logout and re-login to verify

### Phase 5: Initial Data Setup

**On Admin Machine:**

1. **Create test cars:**
   - [ ] Navigate to "Cars"
   - [ ] Click "Create Car"
   - [ ] Enter sample car data
   - [ ] Save
   - [ ] Verify car appears in list

2. **Verify synchronization:**
   - [ ] On employee machine, refresh cars list
   - [ ] Verify test car appears
   - [ ] Confirms data sync working

3. **Test bill creation:**
   - [ ] On employee machine, select available car
   - [ ] Click "Create Bill"
   - [ ] Fill buyer information
   - [ ] Submit
   - [ ] Verify PDF generated
   - [ ] Verify car status changed to "sold"

4. **Verify change log:**
   - [ ] On admin machine, check "Backup & Sync" tab
   - [ ] Verify unsynced changes count > 0
   - [ ] Confirms change tracking working

### Phase 6: Backup Configuration

**On Admin Machine:**

1. **Verify backup directory:**
   - [ ] Open `%APPDATA%\CarShowroom\backups\`
   - [ ] Directory should exist (created automatically)

2. **Test manual backup:**
   - [ ] Navigate to "Backup & Sync"
   - [ ] Click "Run Backup & Push Now"
   - [ ] Wait for completion
   - [ ] Verify backup file created in backups directory
   - [ ] Verify backup record appears in list

3. **Configure working hours (if needed):**
   - [ ] Navigate to "Configuration" → "Working Hours"
   - [ ] Verify season dates are correct
   - [ ] Adjust if necessary
   - [ ] Save changes

4. **Configure remote sync (optional):**
   - [ ] Navigate to "Configuration" → "Sync"
   - [ ] Enter remote endpoint URL (if applicable)
   - [ ] Click "Test Connection"
   - [ ] Save if successful

### Phase 7: Final Verification

**Network Status:**

- [ ] Admin machine shows 3 connected clients
- [ ] All employee machines show "Connected" status

**Functionality Checks:**

- [ ] Admin: Create/update/delete cars ✓
- [ ] Admin: Create/update/delete users ✓
- [ ] Admin: Create/update/delete employees ✓
- [ ] Admin: View bills ✓
- [ ] Admin: Manual backup works ✓
- [ ] Employee: View cars ✓
- [ ] Employee: Create bills ✓
- [ ] Employee: Print bills (PDF opens) ✓

**Data Integrity:**

- [ ] Changes on admin reflected on employees
- [ ] Change log records all mutations
- [ ] Backup contains all data

## Post-Deployment

### Training

- [ ] Admin trained on user/employee management
- [ ] Admin trained on backup/restore procedures
- [ ] Admin trained on configuration changes
- [ ] Employees trained on car viewing and bill creation
- [ ] Employees trained on PDF printing

### Documentation Handoff

- [ ] README.md provided
- [ ] operations.md provided to admin
- [ ] Quick reference guide provided
- [ ] Admin activation credential securely shared
- [ ] Employee credentials securely shared

### Monitoring Setup

- [ ] Schedule weekly backup verification
- [ ] Schedule monthly review of system health
- [ ] Contact person for support identified

### Contingency Plans

- [ ] Backup restore procedure documented
- [ ] Admin machine replacement procedure documented
- [ ] Support contact information provided

## Troubleshooting Guide (for Deployment)

### Issue: Admin activation fails

**Solution:**
- Verify activation credential is correct (case-sensitive)
- Check database file permissions
- Try running as Administrator

### Issue: Employee machines cannot discover admin host

**Solution:**
- Verify firewall rules on admin machine
- Verify all machines on same subnet
- Use manual IP entry: `ipconfig` on admin machine
- Test connectivity: `Test-NetConnection <admin-ip> -Port 8443`

### Issue: Application won't start

**Solution:**
- Check Windows Event Viewer for errors
- Verify minimum Windows 10 version
- Try running as Administrator
- Check antivirus logs (may be blocking)

### Issue: PDF generation fails

**Solution:**
- Check disk space in %APPDATA%
- Verify write permissions
- Check bills directory exists

### Issue: Backup fails

**Solution:**
- Check disk space
- Verify backup directory writable
- Check database is not corrupted
- Try manual backup to verify

## Sign-Off

### Deployment Team

- [ ] Deployed by: _________________ Date: _______
- [ ] Verified by: _________________ Date: _______

### Customer Acceptance

- [ ] Admin training completed
- [ ] Employee training completed
- [ ] All functionality verified
- [ ] Documentation received
- [ ] Accepted by: _________________ Date: _______

## Next Steps

- Schedule follow-up call in 1 week
- Schedule system health check in 1 month
- Provide support contact information
- Set up monitoring alerts (if applicable)

---

**Admin Activation Credential:** `CarShowroom@Admin2024!`

**Default Admin Login:**
- Username: `admin`
- Password: `admin123` (CHANGE IMMEDIATELY)

**Admin Machine IP:** _________________ (record during deployment)

**Deployment Date:** _________________

**Deployed By:** _________________

