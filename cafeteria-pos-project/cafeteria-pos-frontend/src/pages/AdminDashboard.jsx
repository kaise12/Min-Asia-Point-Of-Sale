// src/pages/AdminDashboard.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store';
import { useAdminDashboard } from '../hooks/useAdminDashboard';

// Tab Components
import DashboardTab from './tabs/DashboardTab'; // NEW IMPORT
import ReportsTab from './tabs/ReportsTab';
import MenuTab from './tabs/MenuTab';
import InventoryTab from './tabs/InventoryTab';
import OrdersTab from './tabs/OrdersTab';
import EmployeesTab from './tabs/EmployeesTab';
import UsersTab from './tabs/UsersTab';
import AuditTab from './tabs/AuditTab';
import ZReportTab from './tabs/ZReportTab';

function AdminDashboard() {
  const { user, token, logout } = useAuthStore();
  const navigate = useNavigate();

  // Initialize our enterprise logic hook
  const dashboard = useAdminDashboard(user, token, logout, navigate);

  if (dashboard.ui.loading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#F1F4F9]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-[#0B356F] mb-4"></div>
        <p className="text-[#0B356F] font-black uppercase tracking-widest text-xs">Synchronizing Terminal...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7FE] flex text-gray-800 font-sans">
      
      {/* ==========================================
          SIDEBAR: Min Asia Corporate Identity
      ========================================== */}
      <aside className="w-72 bg-[#0B356F] text-white flex flex-col shadow-2xl z-20">
        <div className="p-8">
          <div className="flex flex-col items-center mb-10">
            <div className="w-20 h-20 bg-white rounded-2xl p-2 mb-4 shadow-xl shadow-black/20 flex items-center justify-center">
              <img src="/MinAsiaLogo.png" alt="Min Asia Logo" className="w-full h-full object-contain" />
            </div>
            <div className="text-center">
              <h1 className="text-xl font-black tracking-tight leading-none">MIN ASIA</h1>
              <p className="text-[9px] font-bold text-[#C19A27] uppercase tracking-[0.3em] mt-1">Cafeteria Management</p>
            </div>
          </div>

          <nav className="space-y-2">
            {[
              // NEW: Split Dashboard and Reports into two separate buttons
              { id: 'dashboard', label: 'Dashboard', icon: '📊', show: dashboard.permissions.canViewReports },
              { id: 'reports', label: 'Data Utilities', icon: '📑', show: dashboard.permissions.canViewReports },
              { id: 'menu', label: 'Menu Items', icon: '🥐', show: dashboard.permissions.canManageMenu },
              { id: 'inventory', label: 'Stock Count', icon: '📦', show: dashboard.permissions.canManageMenu },
              { id: 'orders', label: 'Transactions', icon: '🧾', show: dashboard.permissions.canViewTransactions },
              { id: 'employees', label: 'Employees', icon: '👥', show: dashboard.permissions.canManageEmployees },
              { id: 'users', label: 'System Users', icon: '🔐', show: dashboard.permissions.canManageUsers },
              { id: 'audit', label: 'Audit Logs', icon: '🕵️', show: dashboard.permissions.canViewAudit },
              { id: 'zreport', label: 'End of Day', icon: '💰', show: dashboard.permissions.isAdmin || dashboard.permissions.isSuperAdmin },
            ].map(tab => tab.show && (
              <button
                key={tab.id}
                onClick={() => dashboard.ui.setActiveTab(tab.id)}
                className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl font-black transition-all duration-200 group ${
                  dashboard.ui.activeTab === tab.id 
                  ? 'bg-[#C19A27] text-white shadow-lg shadow-black/30 scale-[1.02]' 
                  : 'text-white/90 hover:bg-white/10 hover:text-white hover:translate-x-1'
                }`}
              >
                <span className={`text-xl transition-transform duration-200 ${dashboard.ui.activeTab === tab.id ? 'scale-110' : 'group-hover:scale-110'}`}>
                  {tab.icon}
                </span>
                <span className="text-[11px] uppercase tracking-[0.15em]">
                  {tab.label}
                </span>
              </button>
            ))}
          </nav>
        </div>

        {/* SIDEBAR BOTTOM ACTIONS */}
        <div className="mt-auto p-6 space-y-4 bg-black/5 border-t border-white/5">
          <button 
            onClick={() => navigate('/')} 
            className="w-full bg-[#C19A27] hover:bg-[#a38221] text-white py-4 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-black/20 flex items-center justify-center gap-3 active:scale-95"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
            Open POS Terminal
          </button>

          <button 
            onClick={dashboard.helpers.handleLogout} 
            className="w-full border-2 border-red-500/50 text-red-400 hover:bg-red-500 hover:border-red-500 hover:text-white py-4 rounded-xl font-black text-[10px] uppercase tracking-[0.2em] transition-all active:scale-95"
          >
            Logout & Lock
          </button>
        </div>
      </aside>

      {/* ==========================================
          MAIN CONTENT: Dynamic Viewport
      ========================================== */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        
        <header className="bg-white/90 backdrop-blur-md border-b border-gray-200 px-10 py-6 flex justify-between items-center shrink-0">
          <div>
            <h2 className="text-2xl font-black text-[#0B356F] capitalize">
              {dashboard.ui.activeTab.replace('-', ' ')}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-tighter">Terminal Live &bull; General Santos City</p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-sm font-black text-gray-900">@{user?.username}</p>
              <span className="text-[10px] font-black bg-[#C19A27]/10 text-[#C19A27] px-2 py-0.5 rounded uppercase tracking-tighter">
                {user?.role}
              </span>
            </div>
            <div className="w-12 h-12 bg-white rounded-xl overflow-hidden border-2 border-gray-100 shadow-sm flex items-center justify-center p-1">
               <img 
                 src={`https://ui-avatars.com/api/?name=${user?.username}&background=0B356F&color=fff&bold=true`} 
                 alt="User Avatar" 
                 className="w-full h-full rounded-lg"
               />
            </div>
          </div>
        </header>

        {dashboard.ui.formMessage.text && (
          <div className="px-10 py-4">
            <div className={`p-4 rounded-2xl font-bold flex items-center gap-3 border shadow-sm animate-bounce ${
              dashboard.ui.formMessage.type === 'success' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
            }`}>
              <span>{dashboard.ui.formMessage.type === 'success' ? '✅' : '⚠️'}</span>
              {dashboard.ui.formMessage.text}
            </div>
          </div>
        )}

        {/* VIEWPORT: Scrollable Content Container */}
        <div className="p-10 overflow-y-auto flex-1">
          
          {/* NEW: Pure Visual Dashboard */}
          {dashboard.ui.activeTab === 'dashboard' && (
            <DashboardTab 
              authHeaders={dashboard.helpers.authHeaders}
              formatPrice={dashboard.helpers.formatPrice}
            />
          )}

          {/* NEW: Data Utilities & Export Tab */}
          {dashboard.ui.activeTab === 'reports' && (
            <ReportsTab 
              authHeaders={dashboard.helpers.authHeaders} 
              showMessage={dashboard.helpers.showMessage}
            />
          )}

          {dashboard.ui.activeTab === 'menu' && (
            <MenuTab 
              categories={dashboard.data.categories}
              products={dashboard.data.products}
              productForm={dashboard.forms.productForm}
              setProductForm={dashboard.forms.setProductForm}
              editingId={dashboard.ui.editingId}
              setEditingId={dashboard.ui.setEditingId}
              isSubmitting={dashboard.ui.isSubmitting}
              setIsSubmitting={dashboard.ui.setIsSubmitting}
              authHeaders={dashboard.helpers.authHeaders}
              showMessage={dashboard.helpers.showMessage}
              loadDashboardData={dashboard.helpers.loadDashboardData}
              handleArchive={dashboard.actions.handleArchive}
              formatPrice={dashboard.helpers.formatPrice}
            />
          )}

          {dashboard.ui.activeTab === 'inventory' && (
            <InventoryTab 
              products={dashboard.data.products}
              authHeaders={dashboard.helpers.authHeaders}
              showMessage={dashboard.helpers.showMessage}
              loadDashboardData={dashboard.helpers.loadDashboardData}
            />
          )}

          {dashboard.ui.activeTab === 'orders' && (
            <OrdersTab 
              salesData={dashboard.data.salesData}
              formatDate={dashboard.helpers.formatDate}
              formatPrice={dashboard.helpers.formatPrice}
              isAdmin={dashboard.permissions.isAdmin}
              isSuperAdmin={dashboard.permissions.isSuperAdmin}
              handleVoidOrder={dashboard.actions.handleVoidOrder}
              authHeaders={dashboard.helpers.authHeaders}
            />
          )}

          {dashboard.ui.activeTab === 'employees' && (
            <EmployeesTab 
              employees={dashboard.data.employees}
              employeeForm={dashboard.forms.employeeForm}
              setEmployeeForm={dashboard.forms.setEmployeeForm}
              editingId={dashboard.ui.editingId}
              setEditingId={dashboard.ui.setEditingId}
              isSubmitting={dashboard.ui.isSubmitting}
              setIsSubmitting={dashboard.ui.setIsSubmitting}
              authHeaders={dashboard.helpers.authHeaders}
              showMessage={dashboard.helpers.showMessage}
              loadDashboardData={dashboard.helpers.loadDashboardData}
              handleArchive={dashboard.actions.handleArchive}
              formatPrice={dashboard.helpers.formatPrice}
              handleGlobalReset={dashboard.actions.handleGlobalReset}
            />
          )}

          {dashboard.ui.activeTab === 'users' && (
            <UsersTab 
              users={dashboard.data.users}
              userForm={dashboard.forms.userForm}
              setUserForm={dashboard.forms.setUserForm}
              authHeaders={dashboard.helpers.authHeaders}
              showMessage={dashboard.helpers.showMessage}
              loadDashboardData={dashboard.helpers.loadDashboardData}
            />
          )}

          {dashboard.ui.activeTab === 'audit' && (
            <AuditTab 
              auditLogs={dashboard.data.auditLogs}
              formatDate={dashboard.helpers.formatDate}
            />
          )}

          {dashboard.ui.activeTab === 'zreport' && (
            <ZReportTab 
              authHeaders={dashboard.helpers.authHeaders}
              formatDate={dashboard.helpers.formatDate}
              formatPrice={dashboard.helpers.formatPrice}
              showMessage={dashboard.helpers.showMessage}
            />
          )}

        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;