import React, { useState } from 'react';

function UsersTab({ users, authHeaders, showMessage, loadDashboardData }) {
  const API_URL = `http://${window.location.hostname}:5001/api`;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null); // Tracks who we are editing
  
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    role: 'Cashier',
    permissions: {
      editEmp: 0, archEmp: 0, menu: 0, viewTrans: 0, settings: 0, reports: 0
    }
  });

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      username: '', password: '', role: 'Cashier',
      permissions: { editEmp: 0, archEmp: 0, menu: 0, viewTrans: 0, settings: 0, reports: 0 }
    });
  };

  const handlePermissionChange = (key) => {
    setFormData(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: prev.permissions[key] === 1 ? 0 : 1
      }
    }));
  };

  const handleEdit = (u) => {
    setEditingId(u.id);
    setFormData({
      username: u.username,
      password: '', // Keep blank so we don't accidentally overwrite it
      role: u.role,
      permissions: {
        editEmp: u.perm_edit_employee || 0,
        archEmp: u.perm_archive_employee || 0,
        menu: u.perm_manage_menu || 0,
        viewTrans: u.perm_view_transactions || 0,
        settings: u.perm_access_settings || 0,
        reports: u.perm_view_reports || 0
      }
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const url = editingId ? `${API_URL}/users/${editingId}` : `${API_URL}/users`;
    const method = editingId ? 'PUT' : 'POST';

    // If creating a new user, password is required. If editing, it's optional.
    if (!editingId && !formData.password) {
        showMessage('error', 'Password is required for new users.');
        setIsSubmitting(false);
        return;
    }

    try {
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      
      if (res.ok) {
        showMessage('success', `User @${formData.username} ${editingId ? 'updated' : 'created'} successfully.`);
        resetForm();
        loadDashboardData();
      } else {
        showMessage('error', data.error || 'Failed to save user.');
      }
    } catch (err) {
      showMessage('error', 'Network error while saving user.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col xl:flex-row gap-8 pb-20">
      
      {/* LEFT COLUMN: Registration / Edit Form */}
      <div className="xl:w-1/3">
        <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden sticky top-0">
          <div className="bg-[#0B356F] p-8 text-white">
            <h3 className="text-xl font-black">{editingId ? 'Edit User Account' : 'Register User'}</h3>
            <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.2em] mt-1">
              System Access & Roles
            </p>
          </div>
          
          <form onSubmit={handleSubmit} className="p-8 space-y-5">
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Username</label>
              <input 
                required type="text" placeholder="cashier_01"
                value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})}
                className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors"
              />
            </div>

            <div>
              <div className="flex justify-between items-end mb-2">
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest">Secure Password</label>
                {editingId && <span className="text-[9px] font-bold text-blue-500">Leave blank to keep current</span>}
              </div>
              <input 
                type="password" placeholder={editingId ? "•••••••• (Unchanged)" : "••••••••"}
                value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})}
                className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">System Role</label>
              <select 
                value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}
                className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors appearance-none bg-white"
              >
                <option value="Cashier">POS Cashier (Restricted)</option>
                <option value="Admin">Manager / Admin</option>
                <option value="SuperAdmin">Super Admin (Full Access)</option>
              </select>
            </div>

            {/* Custom Permissions - Only show if Cashier */}
            {formData.role === 'Cashier' && (
              <div className="pt-4 border-t border-dashed border-gray-200">
                <label className="block text-[10px] font-black text-[#C19A27] uppercase tracking-widest mb-4">Cashier Override Permissions</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { key: 'editEmp', label: 'Edit Staff' },
                    { key: 'menu', label: 'Manage Menu' },
                    { key: 'viewTrans', label: 'View Ledger' },
                    { key: 'reports', label: 'View BI Reports' }
                  ].map(perm => (
                    <label key={perm.key} className="flex items-center gap-3 cursor-pointer group">
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                        formData.permissions[perm.key] ? 'bg-[#0B356F] border-[#0B356F]' : 'border-gray-300 group-hover:border-[#0B356F]'
                      }`}>
                        {formData.permissions[perm.key] ? <span className="text-white text-xs">✔</span> : null}
                      </div>
                      <input 
                        type="checkbox" className="hidden" 
                        checked={formData.permissions[perm.key] === 1}
                        onChange={() => handlePermissionChange(perm.key)}
                      />
                      <span className="text-[10px] font-black uppercase text-gray-600 group-hover:text-[#0B356F] transition-colors">{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-6 flex gap-3">
              <button 
                type="submit" disabled={isSubmitting}
                className="flex-1 bg-[#0B356F] hover:bg-[#082650] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest transition-colors shadow-lg active:scale-95 disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : (editingId ? 'Update User' : 'Create Account')}
              </button>
              {editingId && (
                <button 
                  type="button" onClick={resetForm}
                  className="px-6 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-black transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* RIGHT COLUMN: Directory List */}
      <div className="xl:w-2/3">
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
          
          <div className="p-8 border-b border-gray-100 bg-gray-50/50">
            <h3 className="text-xl font-black text-[#0B356F]">Active System Users</h3>
            <p className="text-xs font-bold text-gray-400 mt-1">Authorized Personnel Only</p>
          </div>

          <table className="w-full text-left">
            <thead>
              <tr className="bg-white text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] border-b-2 border-gray-100">
                <th className="p-6">User Account</th>
                <th className="p-6">System Role</th>
                <th className="p-6 text-right">Status & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {users.map(u => (
                <tr key={u.id} className="hover:bg-blue-50/30 transition-colors group">
                  <td className="p-6">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-white ${
                        u.role === 'SuperAdmin' ? 'bg-purple-600' : 
                        u.role === 'Admin' ? 'bg-[#C19A27]' : 'bg-[#0B356F]'
                      }`}>
                        {u.username[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="font-black text-gray-900 leading-tight">@{u.username}</p>
                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-1">ID: {u.id.toString().padStart(4, '0')}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-6">
                    <span className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                      u.role === 'SuperAdmin' ? 'bg-purple-100 text-purple-700' : 
                      u.role === 'Admin' ? 'bg-amber-100 text-[#C19A27]' : 'bg-blue-50 text-blue-600'
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-6 flex items-center justify-end gap-4 h-full">
                    {/* The Edit Button (Visible on hover) */}
                    <button 
                      onClick={() => handleEdit(u)} 
                      className="opacity-0 group-hover:opacity-100 p-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-all"
                      title="Edit User"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                    </button>
                    
                    {u.is_active === 1 ? (
                       <span className="text-[10px] font-black text-green-500 uppercase tracking-[0.2em] w-16 text-right">● Active</span>
                    ) : (
                       <span className="text-[10px] font-black text-red-400 uppercase tracking-[0.2em] w-16 text-right">Archived</span>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan="3" className="p-12 text-center text-gray-400 font-bold uppercase text-xs tracking-widest">
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default UsersTab;