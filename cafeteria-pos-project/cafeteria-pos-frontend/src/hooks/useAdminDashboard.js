// src/hooks/useAdminDashboard.js
import { useState, useEffect, useCallback } from 'react';

export function useAdminDashboard(user, token, logout, navigate) {
  // ==========================================
  // 🌐 NETWORK CONFIGURATION (CHANGE THIS!)
  // ==========================================
  const BASE_URL = 'http://192.168.1.52:5001'; // <--- PUT YOUR WINDOWS IP ADDRESS HERE!

  // 1. Role & Permission Checks
  const isSuperAdmin = user?.role === 'SuperAdmin';
  const isAdmin = user?.role === 'Admin';
  
  const canManageUsers = isSuperAdmin || isAdmin;
  const canViewAudit = isSuperAdmin || isAdmin;
  const canManageMenu = user?.role !== 'Cashier' || user?.perm_manage_menu === 1;
  const canManageEmployees = user?.role !== 'Cashier' || user?.perm_edit_employee === 1 || user?.perm_archive_employee === 1;
  const canViewTransactions = user?.role !== 'Cashier' || user?.perm_view_transactions === 1;
  const canAccessSettings = user?.role !== 'Cashier' || user?.perm_access_settings === 1;
  const canViewReports = user?.role !== 'Cashier' || user?.perm_view_reports === 1;

  // 2. UI States
  // 2. UI States (SMART DEFAULT TAB LOGIC)
  const defaultTab = canViewReports ? 'reports' 
                   : canManageMenu ? 'menu' 
                   : canViewTransactions ? 'orders' 
                   : 'employees'; // Fallback to whatever they have access to

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [loading, setLoading] = useState(true);
  const [formMessage, setFormMessage] = useState({ type: '', text: '' });
  const [editingId, setEditingId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 3. Data States
  const [salesData, setSalesData] = useState({ recentOrders: [] });
  const [reportsData, setReportsData] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [users, setUsers] = useState([]);
  const [zReportData, setZReportData] = useState(null);

  // 4. Form States
  const [productForm, setProductForm] = useState({ name: '', category_id: '', cost_price: '', price: '', stock_quantity: '', low_stock_threshold: '10' });
  const [employeeForm, setEmployeeForm] = useState({ 
    barcode: '', first_name: '', last_name: '', department: 'Operations', credit_allowed: 1, credit_limit: '', daily_allowance: '50.00' 
  });
  const [userForm, setUserForm] = useState({ username: '', password: '', role: 'Cashier', permissions: { editEmp: 0, archEmp: 0, viewTrans: 0, settings: 0, menu: 0, reports: 0 }});

  // 5. Helpers
  const authHeaders = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
  const formatPrice = (cents) => `₱${((cents || 0) / 100).toFixed(2)}`;
  const formatDate = (dateString) => {
    if (!dateString) return 'No Date';
    try {
      return new Date(dateString).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return 'Invalid Date'; }
  };
  
  const showMessage = (type, text) => { 
    setFormMessage({ type, text }); 
    setTimeout(() => setFormMessage({ type: '', text: '' }), 4000); 
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  // 6. The Master Fetch Function (THE FIX IS HERE)
  const loadDashboardData = useCallback(async () => {
    // We REMOVED the "if (!token) return;" trap here so it always stops the loading spinner.
    setLoading(true);

    // Bulletproof fetchers that return safe empty data if the network blips
    const fetchArray = async (url) => {
        try { const res = await fetch(url, { headers: authHeaders }); return res.ok ? await res.json() : []; } catch (e) { return []; }
    };
    const fetchObj = async (url, fallback) => {
        try { const res = await fetch(url, { headers: authHeaders }); return res.ok ? await res.json() : fallback; } catch (e) { return fallback; }
    };

    try {
        const [cats, menuData, empsData, salesData, usersData, reports, audits, zReport] = await Promise.all([
            fetchArray(`${BASE_URL}/api/categories`),
            canManageMenu ? fetchArray(`${BASE_URL}/api/menu`) : [],
            canManageEmployees ? fetchArray(`${BASE_URL}/api/employees`) : [],
            canViewTransactions ? fetchObj(`${BASE_URL}/api/sales`, { recentOrders: [] }) : { recentOrders: [] },
            canManageUsers ? fetchArray(`${BASE_URL}/api/users`) : [],
            canViewReports ? fetchObj(`${BASE_URL}/api/reports/dashboard`, null) : null,
            canViewAudit ? fetchArray(`${BASE_URL}/api/audit-logs`) : [],
            (isAdmin || isSuperAdmin) ? fetchObj(`${BASE_URL}/api/zreport/generate`, null) : null
        ]);

        setCategories(cats); 
        setProducts(menuData); 
        setEmployees(empsData); 
        setSalesData(salesData); 
        setUsers(usersData); 
        setReportsData(reports); 
        setAuditLogs(audits); 
        setZReportData(zReport);
        
        if (cats.length > 0 && !editingId && !productForm.category_id) {
            setProductForm(prev => ({ ...prev, category_id: cats[0].id }));
        }
    } catch (error) {
        showMessage('error', 'Failed to load dashboard data.');
    } finally {
        // This guarantees the spinner will STOP no matter what happens!
        setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, canManageMenu, canManageEmployees, canViewTransactions, canManageUsers, canViewReports, canViewAudit, isAdmin, isSuperAdmin, editingId, productForm.category_id]);

  useEffect(() => { loadDashboardData(); }, [loadDashboardData]);

  // 7. Global Actions
  const handleVoidOrder = async (id) => {
    if (!window.confirm(`Admin Action Required: Are you sure you want to VOID Order #${id}?`)) return;
    try {
      const res = await fetch(`${BASE_URL}/api/orders/${id}/void`, { method: 'POST', headers: authHeaders });
      const data = await res.json();
      if (res.ok) { showMessage('success', `Order #${id} voided.`); loadDashboardData(); } else { showMessage('error', data.error); }
    } catch (err) { showMessage('error', 'Network error.'); }
  };

  const handleArchive = async (type, id) => {
    if (!window.confirm(`Archive this ${type}?`)) return;
    try {
      const res = await fetch(`${BASE_URL}/api/${type}s/${id}`, { method: 'DELETE', headers: authHeaders });
      if (res.ok) { showMessage('success', `${type} archived.`); loadDashboardData(); } else { const data = await res.json(); showMessage('error', data.error); }
    } catch (err) { showMessage('error', 'Network error.'); }
  };

  const handleGlobalReset = async () => {
    if (!window.confirm("Reset ALL Free Meal balances right now?")) return;
    try {
      const res = await fetch(`${BASE_URL}/api/settings/reset-meals`, { method: 'POST', headers: authHeaders });
      if (res.ok) { showMessage('success', 'All Free Meals reset.'); loadDashboardData(); }
    } catch (err) { showMessage('error', 'Network error.'); }
  };

  const handleFactoryReset = async () => {
    const code = prompt("SUPERADMIN ONLY: Type 'WIPE_EVERYTHING'");
    if (code !== 'WIPE_EVERYTHING') return;
    try {
      const res = await fetch(`${BASE_URL}/api/settings/factory-reset`, { method: 'POST', headers: authHeaders });
      if (res.ok) { alert("System wiped."); window.location.reload(); }
    } catch (err) { showMessage('error', 'Failed to factory reset.'); }
  };

  return {
    permissions: { isSuperAdmin, isAdmin, canManageUsers, canViewAudit, canManageMenu, canManageEmployees, canViewTransactions, canAccessSettings, canViewReports },
    ui: { activeTab, setActiveTab, loading, formMessage, editingId, setEditingId, isSubmitting, setIsSubmitting },
    data: { salesData, reportsData, auditLogs, categories, products, employees, users, zReportData },
    forms: { productForm, setProductForm, employeeForm, setEmployeeForm, userForm, setUserForm },
    helpers: { authHeaders, formatPrice, formatDate, showMessage, loadDashboardData, handleLogout },
    actions: { handleVoidOrder, handleArchive, handleGlobalReset, handleFactoryReset }
  };
}