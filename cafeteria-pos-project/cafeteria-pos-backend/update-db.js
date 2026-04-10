// update-db.js
const db = require('./database');

console.log("Starting Enterprise Database Schema Update...");

// Helper function to safely add columns without crashing if they already exist
const addColumn = (table, column, definition) => {
    try {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
        console.log(`✅ Added column '${column}' to '${table}'`);
    } catch (err) {
        if (err.message.includes('duplicate column name')) {
            console.log(`⚡ Column '${column}' already exists in '${table}', skipping.`);
        } else {
            console.error(`❌ Error adding '${column}' to '${table}':`, err.message);
        }
    }
};

try {
    // 1. Update Users Table (RBAC & Archiving)
    addColumn('users', 'is_active', 'INTEGER DEFAULT 1');
    addColumn('users', 'perm_edit_employee', 'INTEGER DEFAULT 0');
    addColumn('users', 'perm_archive_employee', 'INTEGER DEFAULT 0');
    addColumn('users', 'perm_manage_menu', 'INTEGER DEFAULT 0');
    addColumn('users', 'perm_view_transactions', 'INTEGER DEFAULT 0');
    addColumn('users', 'perm_access_settings', 'INTEGER DEFAULT 0');
    addColumn('users', 'perm_view_reports', 'INTEGER DEFAULT 0');

    // 2. Update Employees & Products (Archiving)
    addColumn('employees', 'is_active', 'INTEGER DEFAULT 1');
    addColumn('products', 'is_active', 'INTEGER DEFAULT 1');

    // 3. Update Orders (Void System)
    addColumn('orders', 'status', "TEXT DEFAULT 'Completed'");

    console.log("=========================================");
    console.log("Database Update Complete! 🎉");
    console.log("You can now safely start your server.");
    console.log("=========================================");

} catch (error) {
    console.error("Critical failure during migration:", error);
}