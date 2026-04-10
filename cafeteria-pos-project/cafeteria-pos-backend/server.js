// server.js
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');
const cron = require('node-cron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = 5001; // Bypassing macOS AirPlay Port
// 🔥 THE RESTART LOCK: Generates a completely new, unbreakable 128-character password every time you type 'node server.js'
const JWT_SECRET = crypto.randomBytes(64).toString('hex'); 
console.log("🔒 Server Security Lock Initialized. All previous sessions invalidated.");

app.use(cors());
app.use(express.json());

// UPDATED FORCE MIGRATION
const migrateEmployees = () => {
    const columns = db.prepare("PRAGMA table_info(employees)").all().map(c => c.name);
    
    const updates = [
        { name: 'first_name', sql: "ALTER TABLE employees ADD COLUMN first_name TEXT DEFAULT ''" },
        { name: 'last_name', sql: "ALTER TABLE employees ADD COLUMN last_name TEXT DEFAULT ''" },
        { name: 'department', sql: "ALTER TABLE employees ADD COLUMN department TEXT DEFAULT 'General'" },
        { name: 'archived', sql: "ALTER TABLE employees ADD COLUMN archived INTEGER DEFAULT 0" } 
    ];

    updates.forEach(u => {
        if (!columns.includes(u.name)) {
            try {
                db.prepare(u.sql).run();
                console.log(`✅ Added missing column: ${u.name}`);
            } catch (e) {
                console.error(`❌ Error adding ${u.name}:`, e.message);
            }
        }
    });
};

migrateEmployees();

// ==========================================
// HARDWARE PRINTER SETUP (Network Bypass)
// ==========================================
const ThermalPrinter = require("node-thermal-printer").printer;
const PrinterTypes = require("node-thermal-printer").types;

const printer = new ThermalPrinter({
  type: PrinterTypes.EPSON,
  interface: 'tcp://127.0.0.1:9100', // Dummy network IP prevents Mac driver crashes
  characterSet: 'SLOVENIA',
  removeSpecialCharacters: false,
  lineCharacter: "=",
});

// ==========================================
// AUTO-MIGRATION ENGINE (Fixes DB schema on boot)
// ==========================================
const columnsToAdd = [
    { table: 'users', col: 'is_active', def: 'INTEGER DEFAULT 1' },
    { table: 'users', col: 'perm_edit_employee', def: 'INTEGER DEFAULT 0' },
    { table: 'users', col: 'perm_archive_employee', def: 'INTEGER DEFAULT 0' },
    { table: 'users', col: 'perm_manage_menu', def: 'INTEGER DEFAULT 0' },
    { table: 'users', col: 'perm_view_transactions', def: 'INTEGER DEFAULT 0' },
    { table: 'users', col: 'perm_access_settings', def: 'INTEGER DEFAULT 0' },
    { table: 'users', col: 'perm_view_reports', def: 'INTEGER DEFAULT 0' },
    { table: 'employees', col: 'is_active', def: 'INTEGER DEFAULT 1' },
    { table: 'employees', col: 'first_name', def: "TEXT DEFAULT ''" },
    { table: 'employees', col: 'last_name', def: "TEXT DEFAULT ''" },
    { table: 'employees', col: 'department', def: "TEXT DEFAULT 'General'" },
    { table: 'products', col: 'is_active', def: 'INTEGER DEFAULT 1' },
    { table: 'products', col: 'cost_price', def: 'INTEGER DEFAULT 0' },
    { table: 'products', col: 'low_stock_threshold', def: 'INTEGER DEFAULT 10' },
    { table: 'orders', col: 'status', def: "TEXT DEFAULT 'Completed'" },
    { table: 'orders', col: 'total_cost', def: 'INTEGER DEFAULT 0' },
    { table: 'orders', col: 'user_id', def: 'INTEGER' }, 
    { table: 'order_items', col: 'price_at_time', def: 'INTEGER DEFAULT 0' }, 
    { table: 'order_items', col: 'cost_at_time', def: 'INTEGER DEFAULT 0' },
    { table: 'orders', col: 'is_settled', def: 'INTEGER DEFAULT 0' }
];

columnsToAdd.forEach(({ table, col, def }) => {
    try {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
        console.log(`[SYSTEM] Auto-added missing column: ${col} to ${table}`);
    } catch (e) {
        // Silently ignore if column already exists
    }
});

// --- DATABASE AUTO-UPDATER FOR TWO-TIER INVENTORY ---
try {
    db.prepare("ALTER TABLE products ADD COLUMN main_stock INTEGER DEFAULT 0").run();
    console.log("✅ Database Upgraded: Added Two-Tier Inventory (main_stock)");
} catch (err) {
    // Column already exists
}

// --- DATABASE AUTO-UPDATER FOR SKU/BARCODES ---
try {
    db.prepare("ALTER TABLE products ADD COLUMN sku TEXT").run();
    console.log("✅ Database Upgraded: Added SKU/Barcode column");
} catch (err) {
    // Column already exists
}

// ==========================================
// HELPER: AUDIT LOGGER
// ==========================================
const logAudit = (userId, action, details) => {
    try {
        db.prepare('INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)')
          .run(userId, action, details);
    } catch (err) { console.error("Audit log failed:", err); }
};

// ==========================================
// MIDDLEWARE: SECURITY & RBAC
// ==========================================
const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        res.status(400).json({ error: 'Invalid token.' });
    }
};

const requireRole = (roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) {
        logAudit(req.user.id, 'UNAUTHORIZED_ACCESS', `Attempted to access restricted route: ${req.originalUrl}`);
        return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    next();
};

const requireReportAccess = (req, res, next) => {
    if (req.user.role === 'SuperAdmin' || req.user.role === 'Admin' || req.user.perm_view_reports === 1) {
        return next();
    }
    logAudit(req.user.id, 'UNAUTHORIZED_REPORT_ACCESS', 'Attempted to view reports.');
    return res.status(403).json({ error: 'You do not have permission to view reports.' });
};

// ==========================================
// 1. AUTHENTICATION & USERS
// ==========================================
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    try {
        const user = db.prepare('SELECT * FROM users WHERE username = ? AND is_active = 1').get(username);
        
        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials (User not found or archived)' });
        }

        const dbPassword = user.password || ''; 
        
        const isPasswordValid = dbPassword.startsWith('$2') 
            ? bcrypt.compareSync(password, dbPassword)
            : password === dbPassword; 

        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Invalid credentials (Wrong password)' });
        }

        const token = jwt.sign({ 
            id: user.id, username: user.username, role: user.role,
            perm_edit_employee: user.perm_edit_employee, perm_archive_employee: user.perm_archive_employee,
            perm_manage_menu: user.perm_manage_menu, perm_view_transactions: user.perm_view_transactions,
            perm_access_settings: user.perm_access_settings, perm_view_reports: user.perm_view_reports
        }, JWT_SECRET, { expiresIn: '12h' });

        logAudit(user.id, 'LOGIN', 'User logged into the system.');
        res.json({ token, user: { id: user.id, username: user.username, role: user.role, ...user } });
    } catch (err) { 
        console.error("🔥 CRITICAL LOGIN ERROR:", err); 
        res.status(500).json({ error: 'Server error during login. Check backend terminal.' }); 
    }
});

app.get('/api/users', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    res.json(db.prepare('SELECT id, username, role, is_active, perm_edit_employee, perm_archive_employee, perm_manage_menu, perm_view_transactions, perm_access_settings, perm_view_reports FROM users').all());
});

app.put('/api/users/:id', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    const { username, password, role, permissions } = req.body;
    try {
        const safePerms = permissions || {};
        let query = `UPDATE users SET username = ?, role = ?, perm_edit_employee = ?, perm_archive_employee = ?, perm_manage_menu = ?, perm_view_transactions = ?, perm_access_settings = ?, perm_view_reports = ?`;
        const params = [username, role, safePerms.editEmp || 0, safePerms.archEmp || 0, safePerms.menu || 0, safePerms.viewTrans || 0, safePerms.settings || 0, safePerms.reports || 0];

        if (password && password.trim() !== '') {
            const hash = bcrypt.hashSync(password, 10);
            query += `, password = ?, password_hash = ?`;
            params.push(hash, hash);
        }

        query += ` WHERE id = ?`;
        params.push(req.params.id);

        db.prepare(query).run(...params);
        res.json({ success: true });
    } catch (err) { 
        res.status(500).json({ error: 'Failed to update user account.' }); 
    }
});

app.post('/api/users', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    const { username, password, role, permissions } = req.body;
    try {
        const safePassword = password || '';
        const safePerms = permissions || {};
        const hash = bcrypt.hashSync(safePassword, 10);
        
        db.prepare(`
            INSERT INTO users (
                username, password, password_hash, role, 
                perm_edit_employee, perm_archive_employee, perm_manage_menu, 
                perm_view_transactions, perm_access_settings, perm_view_reports
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            username, hash, hash, role, 
            safePerms.editEmp || 0, safePerms.archEmp || 0, safePerms.menu || 0, 
            safePerms.viewTrans || 0, safePerms.settings || 0, safePerms.reports || 0
        );
        
        logAudit(req.user.id, 'CREATE_USER', `Created new system user: ${username} (${role})`);
        res.json({ success: true });
    } catch (err) { 
        console.error("🔥 CRITICAL CREATE USER ERROR:", err); 
        res.status(500).json({ error: 'Failed to create user. Check backend terminal.' }); 
    }
});

// ==========================================
// 2. SCAN & EMPLOYEES
// ==========================================
app.post('/api/scan', authenticate, (req, res) => {
    try {
        const employee = db.prepare('SELECT * FROM employees WHERE barcode = ? AND is_active = 1').get(req.body.barcode);
        if (!employee) return res.status(404).json({ error: 'Employee not found or archived' });
        res.json(employee);
    } catch (err) { res.status(500).json({ error: 'Database error' }); }
});

app.get('/api/employees', authenticate, (req, res) => {
    try {
        const employees = db.prepare("SELECT * FROM employees WHERE archived = 0 ORDER BY last_name ASC").all();
        res.json(employees);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/employees/search', authenticate, (req, res) => {
    const { q } = req.query;
    if (!q) return res.json([]);

    try {
        const columns = db.prepare("PRAGMA table_info(employees)").all().map(c => c.name);
        
        let searchFields = ['barcode'];
        if (columns.includes('name')) searchFields.push('name');
        if (columns.includes('first_name')) searchFields.push('first_name');
        if (columns.includes('last_name')) searchFields.push('last_name');

        const whereClause = searchFields.map(field => `${field} LIKE ?`).join(' OR ');
        const archiveFilter = columns.includes('archived') ? "AND archived = 0" : "";
        
        const sql = `SELECT * FROM employees WHERE (${whereClause}) ${archiveFilter} LIMIT 10`;
        const params = searchFields.map(() => `%${q}%`);
        
        const results = db.prepare(sql).all(...params);
        res.json(results);
    } catch (err) {
        console.error("SEARCH ERROR:", err.message);
        res.status(500).json({ error: "Database error during search." });
    }
});

// NEW: BULK IMPORT EMPLOYEES FROM CSV (FIXED SCHEMA)
app.post('/api/employees/bulk', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    const employees = req.body;
    
    if (!Array.isArray(employees) || employees.length === 0) {
        return res.status(400).json({ error: "Invalid or empty CSV data." });
    }

    try {
        // FIX: Removed rfid_uid, added the legacy 'name' column, and set default allowances
        const insert = db.prepare(`
            INSERT OR IGNORE INTO employees (
                barcode, name, first_name, last_name, department, 
                credit_allowed, credit_limit, daily_allowance
            ) VALUES (
                @barcode, @name, @first_name, @last_name, @department, 
                1, 0, 5000
            )
        `);

        let count = 0;
        
        db.transaction(() => {
            for (const emp of employees) {
                const autoBarcode = Math.floor(1000000000 + Math.random() * 9000000000).toString();
                const firstName = emp.first_name || '';
                const lastName = emp.last_name || '';
                const fullName = `${firstName} ${lastName}`.trim() || 'Unknown Staff';
                
                const result = insert.run({
                    barcode: emp.barcode || autoBarcode,
                    name: fullName,
                    first_name: firstName,
                    last_name: lastName,
                    department: emp.department || 'General'
                });

                if (result.changes > 0) count++;
            }
        })();

        logAudit(req.user.id, 'EMPLOYEE_IMPORT', `ADMIN bulk imported ${count} employees via CSV.`);
        res.json({ success: true, imported: count });
    } catch (err) {
        console.error("BULK IMPORT ERROR:", err);
        res.status(500).json({ error: 'Database error during bulk import. Check terminal.' });
    }
});

app.post('/api/employees', authenticate, (req, res) => {
    try {
        const { barcode, first_name, last_name, department, credit_allowed, credit_limit, daily_allowance } = req.body;
        const fullName = `${first_name} ${last_name}`.trim();

        const insert = db.prepare(`
            INSERT INTO employees (
                barcode, name, first_name, last_name, department, credit_allowed, credit_limit, daily_allowance
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);

        insert.run(
            barcode, fullName, first_name, last_name, department, 
            credit_allowed || 1, credit_limit || 0, daily_allowance || 0
        );

        res.json({ success: true });
    } catch (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: "This Barcode ID is already registered." });
        }
        res.status(500).json({ error: "System Error: " + err.message });
    }
});

app.put('/api/employees/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const { barcode, first_name, last_name, department, credit_limit, daily_allowance } = req.body;
    const fullName = `${first_name} ${last_name}`.trim();

    try {
        db.prepare(`
            UPDATE employees 
            SET barcode = ?, name = ?, first_name = ?, last_name = ?, department = ?, credit_limit = ?, daily_allowance = ?
            WHERE id = ?
        `).run(barcode, fullName, first_name, last_name, department, credit_limit, daily_allowance, id);
        
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/employees/:id', authenticate, (req, res) => {
    try {
        db.prepare('UPDATE employees SET archived = 1 WHERE id = ?').run(req.params.id);
        logAudit(req.user.id, 'ARCHIVE_EMPLOYEE', `Archived employee ID: ${req.params.id}`);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Failed to archive employee' }); }
});

app.get('/api/employees/:id/ledger', authenticate, (req, res) => {
    try {
        const ledger = db.prepare(`
            SELECT o.id, o.total_amount, o.payment_method, o.created_at, o.status, u.username as cashier_name
            FROM orders o
            LEFT JOIN users u ON o.user_id = u.id
            WHERE o.employee_id = ?
            ORDER BY o.created_at DESC LIMIT 50
        `).all(req.params.id);
        res.json(ledger);
    } catch (err) { 
        res.status(500).json({ error: 'Failed to fetch employee ledger' }); 
    }
});

// ==========================================
// 3. MENU & INVENTORY
// ==========================================
app.get('/api/categories', authenticate, (req, res) => {
    try { res.json(db.prepare('SELECT * FROM categories').all()); }     
    catch (err) { res.status(500).json({ error: 'Database error' }); }
});

// NEW: ADD A MENU CATEGORY
app.post('/api/categories', authenticate, requireRole(['SuperAdmin', 'Admin', 'Cashier']), (req, res) => {
    const { name } = req.body;
    try {
        const result = db.prepare('INSERT INTO categories (name) VALUES (?)').run(name);
        res.json({ success: true, id: result.lastInsertRowid, name });
    } catch (err) { 
        res.status(500).json({ error: 'Failed to add category.' }); 
    }
});

app.get('/api/menu', authenticate, (req, res) => {
    try {
        res.json(db.prepare(`
            SELECT p.*, c.name as category_name 
            FROM products p 
            LEFT JOIN categories c ON p.category_id = c.id 
            WHERE p.is_active = 1
        `).all());
    } catch (err) { 
        console.error("Menu Fetch Error:", err.message);
        res.status(500).json({ error: 'Database error' }); 
    }
});

app.post('/api/products', authenticate, requireRole(['SuperAdmin', 'Admin', 'Cashier']), (req, res) => {
    const { name, sku, category_id, price, cost_price, stock_quantity, low_stock_threshold } = req.body;
    try {
        if (sku && sku.trim() !== '') {
            const existing = db.prepare('SELECT id FROM products WHERE sku = ?').get(sku);
            if (existing) return res.status(400).json({error: 'That Barcode/SKU is already in use.'});
        }

        db.prepare('INSERT INTO products (name, sku, category_id, price, cost_price, stock_quantity, low_stock_threshold) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(name, sku || null, category_id, price, cost_price, stock_quantity, low_stock_threshold);
        res.json({ success: true });
    } catch (err) { 
        console.error("Menu Add Error:", err.message);
        res.status(500).json({ error: 'Failed to add product.' }); 
    }
});

app.put('/api/products/:id', authenticate, requireRole(['SuperAdmin', 'Admin', 'Cashier']), (req, res) => {
    const { name, sku, category_id, price, cost_price, stock_quantity, low_stock_threshold } = req.body;
    try {
        if (sku && sku.trim() !== '') {
            const existing = db.prepare('SELECT id FROM products WHERE sku = ? AND id != ?').get(sku, req.params.id);
            if (existing) return res.status(400).json({error: 'That Barcode/SKU is already in use by another item.'});
        }

        db.prepare('UPDATE products SET name = ?, sku = ?, category_id = ?, price = ?, cost_price = ?, stock_quantity = ?, low_stock_threshold = ? WHERE id = ?')
          .run(name, sku || null, category_id, price, cost_price, stock_quantity, low_stock_threshold, req.params.id);
        res.json({ success: true });
    } catch (err) { 
        console.error("Menu Update Error:", err.message);
        res.status(500).json({ error: 'Failed to update product.' }); 
    }
});

app.delete('/api/products/:id', authenticate, (req, res) => {
    try {
        db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(req.params.id);
        logAudit(req.user.id, 'ARCHIVE_PRODUCT', `Archived menu item ID: ${req.params.id}`);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Failed to archive product' }); }
});

app.post('/api/inventory/count', authenticate, (req, res) => {
    const { product_id, actual_stock, notes } = req.body;
    try {
        db.transaction(() => {
            const product = db.prepare('SELECT stock_quantity, name FROM products WHERE id = ?').get(product_id);
            const variance = actual_stock - product.stock_quantity;
            db.prepare('INSERT INTO stock_counts (product_id, user_id, expected_stock, actual_stock, variance, notes) VALUES (?, ?, ?, ?, ?, ?)')
              .run(product_id, req.user.id, product.stock_quantity, actual_stock, variance, notes || '');
            db.prepare('UPDATE products SET stock_quantity = ? WHERE id = ?').run(actual_stock, product_id);
            logAudit(req.user.id, 'STOCK_COUNT', `Counted ${product.name}. Expected: ${product.stock_quantity}, Actual: ${actual_stock}, Variance: ${variance}`);
        })();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Failed to log stock count' }); }
});

// ==========================================
// 🛒 PHASE 6: POS CHECKOUT
// ==========================================
app.post('/api/checkout', authenticate, (req, res) => {
    const { cart, employeeId, paymentDetails } = req.body;
    
    if (!cart || cart.length === 0) {
        return res.status(400).json({ error: "Cannot process an empty cart." });
    }

    try {
        let finalOrderId = null; // 👈 1. Create a variable outside the transaction bubble

        db.transaction(() => {
            let totalAmount = 0; 
            let totalCost = 0;
            
            cart.forEach(item => { 
                const price = Number(item.price) || 0;
                const cost = Number(item.cost_price) || 0;
                const qty = Number(item.quantity) || 1;
                totalAmount += (price * qty); 
                totalCost += (cost * qty); 
            });

            totalAmount = Math.round(totalAmount);
            totalCost = Math.round(totalCost);

            if (employeeId && paymentDetails.method === 'Free Meal') {
                const emp = db.prepare('SELECT free_meal_balance FROM employees WHERE id = ?').get(employeeId);
                if (emp.free_meal_balance < totalAmount) {
                    throw new Error("Insufficient Free Meal Balance for this transaction.");
                }
            }

            const orderResult = db.prepare('INSERT INTO orders (employee_id, user_id, total_amount, total_cost, payment_method) VALUES (?, ?, ?, ?, ?)')
                                  .run(employeeId || null, req.user.id, totalAmount, totalCost, paymentDetails.method);
            
            const orderId = orderResult.lastInsertRowid;
            finalOrderId = orderId; // 👈 2. Save it to our outside variable so the frontend can see it!

            const insertItem = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, price_at_time, cost_at_time, price_at_sale) VALUES (?, ?, ?, ?, ?, ?)');
            const updateStock = db.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?');
            
            cart.forEach(item => { 
                const price = Number(item.price) || 0;
                const cost = Number(item.cost_price) || 0;
                const qty = Number(item.quantity) || 1;
                
                insertItem.run(orderId, item.id, qty, price, cost, price); 
                updateStock.run(qty, item.id);
            });

            if (employeeId) {
                if (paymentDetails.method === 'Credit') {
                    db.prepare('UPDATE employees SET credit_balance = credit_balance + ? WHERE id = ?').run(totalAmount, employeeId);
                } else if (paymentDetails.method === 'Free Meal') {
                    db.prepare('UPDATE employees SET free_meal_balance = free_meal_balance - ? WHERE id = ?').run(totalAmount, employeeId);
                }
            }
        })();
        
        // 👈 3. Safely send the variable to the frontend Success Modal
        res.json({ success: true, orderId: finalOrderId });
    } catch (err) { 
        console.error("🚨 CHECKOUT ERROR:", err.message);
    res.status(400).json({ error: err.message }); ` 12`
    }
});

app.get('/api/sales', authenticate, (req, res) => {
    try {
        const recentOrders = db.prepare(`
            SELECT o.id, o.total_amount, o.payment_method, o.created_at, o.status,
                   e.name as employee_name, u.username as cashier_name
            FROM orders o
            LEFT JOIN employees e ON o.employee_id = e.id
            LEFT JOIN users u ON o.user_id = u.id
            ORDER BY o.created_at DESC LIMIT 100
        `).all();
        res.json({ recentOrders });
    } catch (err) { 
        console.error("🔥 CRITICAL SALES ROUTE ERROR:", err); 
        res.status(500).json({ error: 'Failed to fetch sales' }); 
    }
});

app.get('/api/orders/:id', authenticate, (req, res) => {
    try {
        const order = db.prepare(`
            SELECT o.*, u.username as cashier_name, e.name as employee_name
            FROM orders o
            LEFT JOIN users u ON o.user_id = u.id
            LEFT JOIN employees e ON o.employee_id = e.id
            WHERE o.id = ?
        `).get(req.params.id);

        if (!order) return res.status(404).json({ error: 'Order not found' });

        const items = db.prepare(`
            SELECT oi.*, p.name 
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id = ?
        `).all(req.params.id);

        res.json({ ...order, items });
    } catch (err) { res.status(500).json({ error: 'Failed to fetch order details.' }); }
});

app.post('/api/orders/:id/void', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    const orderId = req.params.id;
    try {
        db.transaction(() => {
            const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
            if (!order) throw new Error("Order not found");
            if (order.status === 'Voided') throw new Error("Order is already voided");

            const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
            const updateStock = db.prepare('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?');
            items.forEach(item => { updateStock.run(item.quantity, item.product_id); });

            if (order.employee_id) {
                if (order.payment_method === 'Free Meal') {
                    db.prepare('UPDATE employees SET free_meal_balance = free_meal_balance + ? WHERE id = ?').run(order.total_amount, order.employee_id);
                } else if (order.payment_method === 'Credit') {
                    db.prepare('UPDATE employees SET credit_balance = credit_balance - ? WHERE id = ?').run(order.total_amount, order.employee_id);
                }
            }

            db.prepare("UPDATE orders SET status = 'Voided' WHERE id = ?").run(orderId);
            logAudit(req.user.id, 'VOID_ORDER', `Voided Order #${orderId}. Restored stock and refunded ${order.payment_method} balance.`);
        })();
        res.json({ success: true });
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// ==========================================
// 📦 PHASE 7: TWO-TIER INVENTORY ENGINE
// ==========================================
app.post('/api/inventory/movement', authenticate, (req, res) => {
    const { productId, type, quantity, notes } = req.body;
    const qty = parseInt(quantity, 10);
    
    if (!qty || qty <= 0) return res.status(400).json({error: "Quantity must be greater than 0"});

    try {
        db.transaction(() => {
            const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
            if (!product) throw new Error("Product not found");

            if (type === 'IN') {
                db.prepare('UPDATE products SET main_stock = main_stock + ? WHERE id = ?').run(qty, productId);
            } 
            else if (type === 'TRANSFER') {
                if (product.main_stock < qty) throw new Error(`Only ${product.main_stock} items left in Main Storage!`);
                db.prepare('UPDATE products SET main_stock = main_stock - ?, stock_quantity = stock_quantity + ? WHERE id = ?').run(qty, qty, productId);
            } 
            else if (type === 'OUT_MAIN') {
                if (product.main_stock < qty) throw new Error("Not enough stock in Main Storage to remove.");
                db.prepare('UPDATE products SET main_stock = main_stock - ? WHERE id = ?').run(qty, productId);
            }
            else if (type === 'OUT_POS') {
                if (product.stock_quantity < qty) throw new Error("Not enough stock in POS to remove.");
                db.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?').run(qty, productId);
            }

            try {
                db.prepare('INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)')
                  .run(req.user.id, `STOCK_${type}`, `${qty}x ${product.name} | Note: ${notes || 'None'}`);
            } catch(e) { /* Ignore if audit table isn't setup yet */ }

        })();
        res.json({ success: true });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// ==========================================
// 5. BI REPORTS & ANALYTICS (Dashboard & Exports)
// ==========================================
// THE VISUAL DASHBOARD DATA
app.get('/api/reports/dashboard', authenticate, requireReportAccess, (req, res) => {
    try {
        const summary = db.prepare(`
            SELECT 
                SUM(total_amount) as total_revenue,
                SUM(total_cost) as total_cost,
                (SUM(total_amount) - SUM(total_cost)) as net_profit,
                COUNT(id) as order_count
            FROM orders WHERE status = 'Completed'
        `).get();

        const topProducts = db.prepare(`
            SELECT p.name, SUM(oi.quantity) as total_sold, SUM(oi.quantity * oi.price_at_sale) as total_revenue
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            JOIN orders o ON oi.order_id = o.id
            WHERE o.status = 'Completed'
            GROUP BY p.id ORDER BY total_sold DESC LIMIT 5
        `).all();

        const categorySales = db.prepare(`
            SELECT c.name, SUM(oi.quantity * oi.price_at_sale) as total_revenue
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            JOIN categories c ON p.category_id = c.id
            JOIN orders o ON oi.order_id = o.id
            WHERE o.status = 'Completed'
            GROUP BY c.id ORDER BY total_revenue DESC
        `).all();

        // ==========================================
        // NEW: CASHIER PERFORMANCE
        // ==========================================
        const cashierSales = db.prepare(`
            SELECT u.username, COUNT(o.id) as transactions, SUM(o.total_amount) as total_revenue
            FROM orders o
            JOIN users u ON o.user_id = u.id
            WHERE o.status = 'Completed'
            GROUP BY u.id ORDER BY total_revenue DESC LIMIT 5
        `).all();

        // ==========================================
        // NEW: HISTORICAL TIMELINE FOR CSS CHART
        // ==========================================
        const trendData = db.prepare(`
            SELECT DATE(created_at) as date, SUM(total_amount) as total_revenue
            FROM orders 
            WHERE status = 'Completed'
            GROUP BY DATE(created_at)
            ORDER BY date ASC
        `).all();

        res.json({
            summary: {
                total_revenue: summary.total_revenue || 0,
                total_cost: summary.total_cost || 0,
                net_profit: summary.net_profit || 0,
                order_count: summary.order_count || 0
            },
            topProducts, categorySales, cashierSales, trendData
        });
    } catch (err) { res.status(500).json({ error: "Failed to compile BI analytics." }); }
});

app.get('/api/reports/payroll-export', authenticate, requireReportAccess, (req, res) => {
    const { start, end } = req.query; 
    try {
        const records = db.prepare(`
            SELECT 
                e.barcode as employee_id, e.first_name, e.last_name, e.department,
                SUM(o.total_amount) as total_spent, COUNT(o.id) as transaction_count
            FROM orders o
            JOIN employees e ON o.employee_id = e.id
            /* 👇 ADDED "AND o.is_settled = 0" SO IT ONLY PULLS PENDING DEDUCTIONS 👇 */
            WHERE o.payment_method = 'Credit' AND o.status = 'Completed' AND o.is_settled = 0 AND DATE(o.created_at) BETWEEN ? AND ?
            GROUP BY e.id
        `).all(start, end);

        const totalAmount = records.reduce((sum, r) => sum + r.total_spent, 0);
        const day = new Date(start).getDate();
        const payCycle = day <= 15 ? "first_half" : "second_half";

        res.json({
            meta: {
                pay_cycle: payCycle,
                period_start: start,
                period_end: end,
                exported_at: new Date().toISOString(),
                total_amount: totalAmount / 100,
                record_count: records.length
            },
            records: records.map(r => ({
                employee_id: r.employee_id,
                first_name: r.first_name || "N/A",
                last_name: r.last_name || "N/A",
                department: r.department,
                amount: r.total_spent / 100,
                transaction_count: r.transaction_count
            }))
        });
    } catch (err) { res.status(500).json({ error: "Failed to generate payroll export." }); }
});

app.get('/api/reports/sales-export', authenticate, requireReportAccess, (req, res) => {
    const { type, start, end } = req.query; 
    try {
        let data = [];
        if (type === 'master') {
            data = db.prepare(`
                SELECT o.id as order_id, o.created_at as date, (o.total_amount / 100.0) as amount_php, 
                       o.payment_method, u.username as cashier, e.name as employee
                FROM orders o
                LEFT JOIN users u ON o.user_id = u.id
                LEFT JOIN employees e ON o.employee_id = e.id
                WHERE o.status = 'Completed' AND DATE(o.created_at) BETWEEN ? AND ?
                ORDER BY o.created_at DESC
            `).all(start, end);
        } else if (type === 'product') {
            data = db.prepare(`
                SELECT p.name as product, c.name as category, SUM(oi.quantity) as qty_sold, (SUM(oi.quantity * oi.price_at_sale) / 100.0) as revenue_php
                FROM order_items oi
                JOIN products p ON oi.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
                JOIN orders o ON oi.order_id = o.id
                WHERE o.status = 'Completed' AND DATE(o.created_at) BETWEEN ? AND ?
                GROUP BY p.id ORDER BY revenue_php DESC
            `).all(start, end);
        } else if (type === 'cashier') {
            data = db.prepare(`
                SELECT u.username as cashier, COUNT(o.id) as transactions, (SUM(o.total_amount) / 100.0) as total_revenue_php
                FROM orders o
                JOIN users u ON o.user_id = u.id
                WHERE o.status = 'Completed' AND DATE(o.created_at) BETWEEN ? AND ?
                GROUP BY u.id ORDER BY total_revenue_php DESC
            `).all(start, end);
        } 
        // ==========================================
        // NEW: INVENTORY MOVEMENT AUDIT EXPORT
        // ==========================================
        else if (type === 'inventory') {
            data = db.prepare(`
                SELECT 
                    a.created_at as Date_and_Time,
                    u.username as Authorized_Manager,
                    REPLACE(a.action, 'STOCK_', '') as Movement_Type,
                    a.details as Movement_Details
                FROM audit_logs a
                LEFT JOIN users u ON a.user_id = u.id
                WHERE a.action LIKE 'STOCK_%' AND DATE(a.created_at) BETWEEN ? AND ?
                ORDER BY a.created_at DESC
            `).all(start, end);
        }
        res.json(data);
    } catch (err) { res.status(500).json({ error: "Export failed." }); }
});

app.get('/api/reports/employee/:id', authenticate, (req, res) => {
    try {
        const totalSpent = db.prepare(`SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE employee_id = ? AND status = 'Completed'`).get(req.params.id);
        const favoriteItems = db.prepare(`
            SELECT p.name, SUM(oi.quantity) as times_bought
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.id
            JOIN products p ON oi.product_id = p.id
            WHERE o.employee_id = ? AND o.status = 'Completed'
            GROUP BY p.id ORDER BY times_bought DESC LIMIT 5
        `).all(req.params.id);
        
        res.json({ totalSpent: totalSpent.total, favoriteItems });
    } catch (err) { res.status(500).json({ error: 'Failed to fetch analytics' }); }
});

app.get('/api/audit-logs', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    try {
        res.json(db.prepare(`
            SELECT a.*, u.username FROM audit_logs a 
            LEFT JOIN users u ON a.user_id = u.id 
            ORDER BY a.created_at DESC LIMIT 100
        `).all());
    } catch (err) { res.status(500).json({ error: 'Failed to load logs' }); }
});

// ==========================================
// 6. GLOBAL SETTINGS
// ==========================================
app.post('/api/settings/reset-meals', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    try {
        db.prepare('UPDATE employees SET free_meal_balance = daily_allowance WHERE is_active = 1').run();
        logAudit(req.user.id, 'MANUAL_RESET', 'Manually forced reset of all active employee Free Meal balances.');
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Failed to reset meals' }); }
});

app.post('/api/settings/factory-reset', authenticate, requireRole(['SuperAdmin']), (req, res) => {
    try {
        db.transaction(() => {
            db.prepare('DELETE FROM order_items').run();
            db.prepare('DELETE FROM orders').run();
            db.prepare('DELETE FROM stock_counts').run();
            db.prepare('DELETE FROM z_reports').run();
            db.prepare('DELETE FROM time_logs').run();
            db.prepare('DELETE FROM audit_logs').run();
            db.prepare('DELETE FROM products').run();
            db.prepare('DELETE FROM categories').run();
            db.prepare('DELETE FROM employees').run();
            db.prepare("DELETE FROM users WHERE role != 'SuperAdmin'").run(); 
            logAudit(req.user.id, 'FACTORY_RESET', 'SUPERADMIN executed total system data wipe.');
        })();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Failed factory reset' }); }
});


// NEW: GLOBAL CREDIT RESET (For Payroll Processing)
app.post('/api/settings/reset-credits', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    try {
        db.transaction(() => {
            // 1. Zero out the live employee balances
            db.prepare('UPDATE employees SET credit_balance = 0 WHERE is_active = 1').run();
            
            // 2. Mark all existing pending credit receipts as "Settled"
            db.prepare("UPDATE orders SET is_settled = 1 WHERE payment_method = 'Credit' AND status = 'Completed' AND is_settled = 0").run();
            
            logAudit(req.user.id, 'CREDIT_RESET', 'ADMIN triggered global wipe of credit balances and marked pending transactions as settled.');
        })();
        res.json({ success: true });
    } catch (err) { 
        res.status(500).json({ error: 'Failed to reset employee credits.' }); 
    }
});

// ==========================================
// 7. TIME CLOCK & SHIFT MANAGEMENT
// ==========================================
app.get('/api/timeclock/status', authenticate, (req, res) => {
    try {
        const activeShift = db.prepare('SELECT * FROM time_logs WHERE user_id = ? AND clock_out IS NULL').get(req.user.id);
        res.json({ isClockedIn: !!activeShift, shift: activeShift });
    } catch (err) { res.status(500).json({ error: 'Failed to check timeclock status.' }); }
});

app.post('/api/timeclock/toggle', authenticate, (req, res) => {
    try {
        const activeShift = db.prepare('SELECT id FROM time_logs WHERE user_id = ? AND clock_out IS NULL').get(req.user.id);
        if (activeShift) {
            db.prepare('UPDATE time_logs SET clock_out = CURRENT_TIMESTAMP WHERE id = ?').run(activeShift.id);
            logAudit(req.user.id, 'CLOCK_OUT', 'User clocked out of shift.');
            res.json({ success: true, isClockedIn: false, message: 'Clocked out successfully.' });
        } else {
            db.prepare('INSERT INTO time_logs (user_id) VALUES (?)').run(req.user.id);
            logAudit(req.user.id, 'CLOCK_IN', 'User clocked in for shift.');
            res.json({ success: true, isClockedIn: true, message: 'Clocked in successfully.' });
        }
    } catch (err) { res.status(500).json({ error: 'Failed to toggle timeclock.' }); }
});

// ==========================================
// 8. Z-REPORT & DRAWER RECONCILIATION
// ==========================================
app.get('/api/zreport/generate', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    try {
        const lastZReport = db.prepare('SELECT created_at FROM z_reports ORDER BY created_at DESC LIMIT 1').get();
        const sinceTime = lastZReport ? lastZReport.created_at : '1970-01-01 00:00:00';

        const cashSales = db.prepare(`SELECT SUM(total_amount) as total_cash FROM orders WHERE status = 'Completed' AND payment_method = 'Cash' AND created_at > ?`).get(sinceTime);
        const allSales = db.prepare(`SELECT payment_method, SUM(total_amount) as total FROM orders WHERE status = 'Completed' AND created_at > ? GROUP BY payment_method`).all(sinceTime);

        res.json({ since: sinceTime, expectedCash: cashSales?.total_cash || 0, breakdown: allSales });
    } catch (err) { res.status(500).json({ error: 'Failed to generate Z-Report data.' }); }
});

app.post('/api/zreport/submit', authenticate, requireRole(['SuperAdmin', 'Admin']), (req, res) => {
    const { expected_cash, actual_cash, notes } = req.body;
    try {
        db.transaction(() => {
            const variance = actual_cash - expected_cash;
            db.prepare('INSERT INTO z_reports (user_id, expected_cash, actual_cash, variance, notes) VALUES (?, ?, ?, ?, ?)').run(req.user.id, expected_cash, actual_cash, variance, notes || '');
            logAudit(req.user.id, 'Z_REPORT', `Z-Report filed. Variance: ${variance}. Notes: ${notes}`);
        })();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Failed to submit Z-Report.' }); }
});

// ==========================================
// 9. HARDWARE CONTROL (ESC/POS)
// ==========================================
app.post('/api/hardware/open-drawer', authenticate, async (req, res) => {
    try {
        printer.clear();
        printer.openCashDrawer();
        await printer.execute();
        logAudit(req.user.id, 'OPEN_DRAWER', 'Manually kicked open the cash drawer.');
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Failed to communicate with physical hardware.' }); }
});

app.post('/api/hardware/print-receipt', authenticate, async (req, res) => {
    const { orderId, totalAmount, paymentMethod, items } = req.body;
    try {
        printer.clear();
        printer.alignCenter();
        printer.println("BREAD RUN / CAFETERIA");
        printer.println("123 Business Way, Gen San");
        printer.drawLine();
        
        printer.alignLeft();
        printer.println(`Order ID: #${orderId}`);
        printer.println(`Cashier: @${req.user.username}`);
        printer.drawLine();

        items.forEach(item => { printer.leftRight(`${item.quantity}x ${item.name}`, `P${(item.price/100).toFixed(2)}`); });

        printer.drawLine();
        printer.bold(true);
        printer.leftRight("TOTAL:", `P${(totalAmount/100).toFixed(2)}`);
        printer.bold(false);
        printer.leftRight("PAYMENT:", paymentMethod);
        
        printer.drawLine();
        printer.alignCenter();
        printer.println("Thank you for your business!");
        printer.cut();

        if (paymentMethod === 'Cash') printer.openCashDrawer();

        await printer.execute();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Failed to print receipt.' }); }
});

app.post('/api/hardware/print-zreport', authenticate, requireRole(['SuperAdmin', 'Admin']), async (req, res) => {
    const { since, expectedCash, actualCash, variance, breakdown, notes } = req.body;
    try {
        printer.clear();
        printer.alignCenter();
        printer.bold(true);
        printer.setTextSize(1, 1);
        printer.println("DAILY Z-REPORT SUMMARY");
        printer.setTextSize(0, 0);
        printer.bold(false);
        printer.println(new Date().toLocaleString());
        printer.drawLine();

        printer.alignLeft();
        printer.println(`Reporting Period Since:`);
        printer.println(`${since}`);
        printer.println(`Printed By: @${req.user.username}`);
        printer.drawLine();

        printer.bold(true);
        printer.leftRight("EXPECTED CASH:", `P${(expectedCash/100).toFixed(2)}`);
        printer.leftRight("ACTUAL CASH:", `P${(actualCash/100).toFixed(2)}`);
        
        printer.leftRight("VARIANCE:", `P${(variance/100).toFixed(2)}`);
        printer.bold(false);
        
        printer.drawLine();
        printer.println("SALES BY METHOD:");
        breakdown.forEach(b => {
            printer.leftRight(`  ${b.payment_method}:`, `P${(b.total/100).toFixed(2)}`);
        });

        if (notes) {
            printer.drawLine();
            printer.println("MANAGER NOTES:");
            printer.println(notes);
        }

        printer.drawLine();
        printer.alignCenter();
        printer.println("DRAWER RECONCILED");
        printer.println("Please deposit cash securely.");
        printer.cut();

        await printer.execute();
        res.json({ success: true });
    } catch (err) {
        console.error("Z-Report Print Error:", err);
        res.status(500).json({ error: 'Failed to print physical Z-Report.' });
    }
});

// ==========================================
// 10. AUTOMATED DATABASE BACKUP ENGINE
// ==========================================
const backupDir = path.join(__dirname, 'backups');
if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);

cron.schedule('0 23 * * *', async () => {
    const dateStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
    const backupPath = path.join(backupDir, `backup-${dateStr}.sqlite`);
    try {
        console.log(`[SYSTEM] Starting automated database backup: ${backupPath}`);
        await db.backup(backupPath);
        console.log(`[SYSTEM] Backup completed successfully.`);
        logAudit(1, 'SYSTEM_BACKUP', `Automated daily backup created: backup-${dateStr}.sqlite`);
    } catch (error) {
        console.error(`[SYSTEM ERROR] Database backup failed:`, error);
        logAudit(1, 'BACKUP_FAILED', `Automated backup failed: ${error.message}`);
    }
});

// ==========================================
// MIN ASIA: SYSTEM HEALTH CHECK
// ==========================================
const runSystemHealthCheck = () => {
    console.log("\n--- 🛡️  MIN ASIA SYSTEM HEALTH CHECK ---");
    
    try {
        const columns = db.prepare("PRAGMA table_info(employees)").all();
        const columnNames = columns.map(c => c.name);
        
        const requiredFields = ['first_name', 'last_name', 'department', 'archived', 'barcode'];
        const missing = requiredFields.filter(f => !columnNames.includes(f));

        if (missing.length === 0) {
            console.log("✅ Database Schema: ALL COLUMNS VERIFIED");
        } else {
            console.error(`❌ Database Schema: MISSING COLUMNS (${missing.join(', ')})`);
        }

        const stats = db.prepare(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN archived = 1 THEN 1 ELSE 0 END) as archived_count,
                SUM(CASE WHEN first_name IS NULL OR first_name = '' THEN 1 ELSE 0 END) as legacy_records
            FROM employees
        `).get();

        console.log(`📊 Employee Stats: ${stats.total} Total | ${stats.archived_count || 0} Archived`);
        
        if (stats.legacy_records > 0) {
            console.log(`⚠️  Legacy Alert: ${stats.legacy_records} records have no First Name. (POS will use 'Smart Name' fallback)`);
        }

        const catCount = db.prepare("SELECT COUNT(*) as count FROM categories").get();
        console.log(`🍴 Menu Status: ${catCount.count} Categories detected`);

    } catch (err) {
        console.error("🚨 HEALTH CHECK FAILED:", err.message);
    }
    console.log("---------------------------------------\n");
};

setTimeout(runSystemHealthCheck, 2000);

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Min Asia Backend running on network port ${PORT}`);
});