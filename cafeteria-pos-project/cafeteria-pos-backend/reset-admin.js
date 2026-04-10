// reset-admin.js
const bcrypt = require('bcryptjs');
const db = require('./database');

// ⚠️ Change this to whatever you want your new password to be!
const NEW_PASSWORD = 'admin'; 

console.log("Starting SuperAdmin account reset...");

try {
    // 1. SAFELY INJECT THE MISSING PASSWORD COLUMN FIRST
    try {
        db.exec("ALTER TABLE users ADD COLUMN password TEXT");
        console.log("✅ Forged missing 'password' column into the database.");
    } catch (e) {
        // Silently ignore if the column actually does exist and something else went wrong
    }

    // 2. CREATE THE HASH
    const hash = bcrypt.hashSync(NEW_PASSWORD, 10);
    
    // 3. CHECK FOR ADMIN
    const existingAdmin = db.prepare("SELECT * FROM users WHERE username = 'superadmin'").get();

    if (existingAdmin) {
        // Update the existing account
        db.prepare(`
            UPDATE users 
            SET password = ?, role = 'SuperAdmin', is_active = 1 
            WHERE username = 'superadmin'
        `).run(hash);
        
        console.log(`✅ Success! Existing 'superadmin' password has been reset to: ${NEW_PASSWORD}`);
    } else {
        // Create from scratch
        db.prepare(`
            INSERT INTO users (
                username, password, role, is_active, 
                perm_edit_employee, perm_archive_employee, perm_manage_menu, 
                perm_view_transactions, perm_access_settings, perm_view_reports
            ) VALUES (?, ?, 'SuperAdmin', 1, 1, 1, 1, 1, 1, 1)
        `).run('superadmin', hash);
        
        console.log(`✅ Success! New 'superadmin' account created with password: ${NEW_PASSWORD}`);
    }

} catch (error) {
    console.error("❌ Critical failure during reset:", error.message);
}