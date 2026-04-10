import React, { useState, useRef } from 'react';

function EmployeesTab({ 
  employees, 
  employeeForm, 
  setEmployeeForm, 
  editingId, 
  setEditingId, 
  isSubmitting, 
  setIsSubmitting, 
  authHeaders, 
  showMessage, 
  loadDashboardData, 
  handleArchive,
  formatPrice, 
  handleGlobalReset 
}) {

  const API_URL = `http://${window.location.hostname}:5001/api`;

  const [directorySearch, setDirectorySearch] = useState('');

  // Ledger Modal States
  const [showLedger, setShowLedger] = useState(false);
  const [ledgerEmployee, setLedgerEmployee] = useState(null);
  const [ledgerData, setLedgerData] = useState([]);
  const [isLoadingLedger, setIsLoadingLedger] = useState(false);

  // ==========================================
  // NEW: CSV IMPORT STATES & REFS
  // ==========================================
  const fileInputRef = useRef(null);
  const [isImporting, setIsImporting] = useState(false);

  const formatDateLocal = (dateString) => {
    try {
      return new Date(dateString).toLocaleString('en-PH', { 
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
      });
    } catch (e) { return 'Invalid Date'; }
  };

  const resetForm = () => {
    setEmployeeForm({ barcode: '', first_name: '', last_name: '', department: 'Operations', credit_limit: '', daily_allowance: '50.00' });
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const url = editingId ? `${API_URL}/employees/${editingId}` : `${API_URL}/employees`;
    const method = editingId ? 'PUT' : 'POST';

    const payload = {
      ...employeeForm,
      credit_limit: Math.round(parseFloat(employeeForm.credit_limit || 0) * 100),
      daily_allowance: Math.round(parseFloat(employeeForm.daily_allowance || 0) * 100)
    };

    try {
      const res = await fetch(url, { method, headers: authHeaders, body: JSON.stringify(payload) });
      const data = await res.json();
      
      if (res.ok) {
        showMessage('success', `Employee ${editingId ? 'updated' : 'registered'} successfully.`);
        resetForm();
        loadDashboardData();
      } else {
        showMessage('error', data.error || 'Failed to save employee.');
      }
    } catch (err) {
      showMessage('error', 'Network error while saving.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (emp) => {
    setEditingId(emp.id);
    setEmployeeForm({
      barcode: emp.barcode,
      first_name: emp.first_name || '',
      last_name: emp.last_name || '',
      department: emp.department || 'General',
      credit_limit: (emp.credit_limit / 100).toFixed(2),
      daily_allowance: (emp.daily_allowance / 100).toFixed(2)
    });
  };

  const openLedger = async (emp) => {
    setLedgerEmployee(emp);
    setShowLedger(true);
    setIsLoadingLedger(true);
    try {
      const res = await fetch(`${API_URL}/employees/${emp.id}/ledger`, { headers: authHeaders });
      if (res.ok) {
        setLedgerData(await res.json());
      } else {
        showMessage('error', 'Failed to load transaction history.');
      }
    } catch (err) {
      showMessage('error', 'Network error loading ledger.');
    } finally {
      setIsLoadingLedger(false);
    }
  };

  // ==========================================
  // NEW: NATIVE CSV PARSER & UPLOADER
  // ==========================================
  const handleDownloadTemplate = () => {
    const csvContent = "barcode,first_name,last_name,department\nEMP-1001,Juan,Dela Cruz,Operations\nEMP-1002,Maria,Santos,Production\n,Blank Barcode,Will Auto-Generate,Logistics";
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', "Min_Asia_Employee_Template.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      showMessage('error', 'Invalid file format. Please upload a .csv file.');
      return;
    }

    setIsImporting(true);
    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const text = event.target.result;
        // Split by newlines, handling both \n and \r\n
        const rows = text.split(/\r?\n/).filter(row => row.trim() !== '');
        
        if (rows.length < 2) {
            throw new Error("File is empty or missing data rows.");
        }

        const headers = rows[0].toLowerCase().split(',').map(h => h.trim());
        const expectedHeaders = ['barcode', 'first_name', 'last_name', 'department'];
        
        // Ensure the uploaded CSV has the correct columns
        const isValidFormat = expectedHeaders.every(h => headers.includes(h));
        if (!isValidFormat) {
            throw new Error(`Invalid headers. Required: ${expectedHeaders.join(', ')}`);
        }

        const parsedData = [];
        for (let i = 1; i < rows.length; i++) {
            const values = rows[i].split(',').map(v => v.trim());
            
            // Build the employee object dynamically based on header index
            let emp = {};
            expectedHeaders.forEach(header => {
                const index = headers.indexOf(header);
                emp[header] = index !== -1 ? values[index] : '';
            });
            
            // Only add if there is at least a name
            if (emp.first_name || emp.last_name) {
                parsedData.push(emp);
            }
        }

        if (parsedData.length === 0) throw new Error("No valid employee records found in file.");

        // Send the JSON payload to the backend
        const res = await fetch(`${API_URL}/employees/bulk`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify(parsedData)
        });

        const data = await res.json();
        
        if (res.ok) {
            showMessage('success', `Successfully imported ${data.imported} employees!`);
            loadDashboardData(); // Refresh the list
        } else {
            showMessage('error', data.error || 'Failed to import employees.');
        }

      } catch (err) {
        showMessage('error', `Import Error: ${err.message}`);
      } finally {
        setIsImporting(false);
        // Reset the file input so they can upload the same file again if needed
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    reader.readAsText(file);
  };

  const filteredEmployees = employees.filter(emp => {
    const searchLower = directorySearch.toLowerCase();
    const fullName = (emp.first_name ? `${emp.first_name} ${emp.last_name}` : emp.name || '').toLowerCase();
    const barcode = (emp.barcode || '').toLowerCase();
    const dept = (emp.department || '').toLowerCase();

    return fullName.includes(searchLower) || barcode.includes(searchLower) || dept.includes(searchLower);
  });

  return (
    <div className="flex flex-col xl:flex-row gap-8 pb-20 relative">
      
      {/* LEFT COLUMN: Registration Form */}
      <div className="xl:w-1/3">
        <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden sticky top-0">
          <div className="bg-[#0B356F] p-8 text-white">
            <h3 className="text-xl font-black">{editingId ? 'Edit Profile' : 'Register Staff'}</h3>
            <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.2em] mt-1">
              Internal Credit & ID Setup
            </p>
          </div>
          
          <form onSubmit={handleSubmit} className="p-8 space-y-5">
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">ID Barcode</label>
              <input 
                required type="text" placeholder="e.g. EMP-001"
                value={employeeForm.barcode} onChange={e => setEmployeeForm({...employeeForm, barcode: e.target.value})}
                className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">First Name</label>
                <input 
                  required type="text" placeholder="Juan"
                  value={employeeForm.first_name} onChange={e => setEmployeeForm({...employeeForm, first_name: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Last Name</label>
                <input 
                  required type="text" placeholder="Dela Cruz"
                  value={employeeForm.last_name} onChange={e => setEmployeeForm({...employeeForm, last_name: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Department</label>
              <select 
                value={employeeForm.department} onChange={e => setEmployeeForm({...employeeForm, department: e.target.value})}
                className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors appearance-none bg-white"
              >
                <option value="Operations">Operations</option>
                <option value="Production">Production</option>
                <option value="Management">Management</option>
                <option value="IT">IT Support</option>
                <option value="Logistics">Logistics</option>
                <option value="General">General Staff</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-dashed border-gray-200">
              <div>
                <label className="block text-[10px] font-black text-blue-500 uppercase tracking-widest mb-2">Daily Meal (₱)</label>
                <input 
                  required type="number" min="0" step="0.01"
                  value={employeeForm.daily_allowance} onChange={e => setEmployeeForm({...employeeForm, daily_allowance: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-blue-400 outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-[#C19A27] uppercase tracking-widest mb-2">Credit Limit (₱)</label>
                <input 
                  required type="number" min="0" step="0.01"
                  value={employeeForm.credit_limit} onChange={e => setEmployeeForm({...employeeForm, credit_limit: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#C19A27] outline-none transition-colors"
                />
              </div>
            </div>

            <div className="pt-6 flex gap-3">
              <button 
                type="submit" disabled={isSubmitting}
                className="flex-1 bg-[#0B356F] hover:bg-[#082650] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest transition-colors shadow-lg active:scale-95 disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : (editingId ? 'Update Record' : 'Save Employee')}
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
          
          <div className="p-8 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gray-50/50">
            <div>
              <h3 className="text-xl font-black text-[#0B356F]">Staff Directory</h3>
              <p className="text-xs font-bold text-gray-400 mt-1">{filteredEmployees.length} Active Records</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              {/* HIDDEN FILE INPUT */}
              <input 
                type="file" 
                accept=".csv" 
                className="hidden" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
              />
              
              {/* BULK IMPORT BUTTONS */}
              <button 
                onClick={handleDownloadTemplate}
                className="shrink-0 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm transition-all flex items-center gap-2"
                title="Download CSV Template"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                Template
              </button>
              
              <button 
                onClick={() => fileInputRef.current.click()}
                disabled={isImporting}
                className="shrink-0 bg-green-50 border border-green-100 text-green-600 hover:bg-green-100 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm transition-all flex items-center gap-2 disabled:opacity-50"
                title="Upload Filled CSV File"
              >
                {isImporting ? (
                   <span className="animate-pulse">Uploading...</span>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                    Import CSV
                  </>
                )}
              </button>

              <div className="w-full sm:w-px sm:h-8 bg-gray-200 mx-1 hidden sm:block"></div>

              <input
                type="text"
                placeholder="Search ID, Name, or Dept..."
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                className="flex-1 sm:w-48 border-2 border-gray-200 px-4 py-3 rounded-xl text-xs font-bold focus:border-[#0B356F] outline-none transition-colors"
              />
              
              <button 
                onClick={handleGlobalReset}
                className="shrink-0 bg-white border border-blue-100 text-blue-600 hover:bg-blue-50 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm transition-all"
                title="Reset All Daily Free Meals"
              >
                🔄 Reset Meals
              </button>
            </div>
          </div>

          <table className="w-full text-left">
            <thead>
              <tr className="bg-white text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] border-b-2 border-gray-100">
                <th className="p-6">Employee Info</th>
                <th className="p-6">Department</th>
                <th className="p-6 text-right">Free Meal Left</th>
                <th className="p-6 text-right">Credit Utilized</th>
                <th className="p-6 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredEmployees.map(emp => {
                const fullName = emp.first_name ? `${emp.first_name} ${emp.last_name}` : emp.name;
                const utilizedCredit = formatPrice(emp.credit_balance);
                const maxCredit = formatPrice(emp.credit_limit);

                return (
                  <tr key={emp.id} className="hover:bg-blue-50/30 transition-colors group">
                    <td className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-[#0B356F]/10 text-[#0B356F] rounded-xl flex items-center justify-center font-black">
                          {emp.first_name?.[0] || emp.name?.[0]}
                        </div>
                        <div>
                          <p className="font-black text-gray-900 leading-tight">{fullName}</p>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1 font-mono">
                            {emp.barcode}
                          </p>
                        </div>
                      </div>
                    </td>
                    
                    <td className="p-6">
                      <span className="bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest">
                        {emp.department || 'General'}
                      </span>
                    </td>

                    <td className="p-6 text-right">
                      <p className="font-black text-blue-500">{formatPrice(emp.free_meal_balance)}</p>
                      <p className="text-[9px] font-bold text-gray-400 uppercase mt-1">
                        Daily: {formatPrice(emp.daily_allowance)}
                      </p>
                    </td>

                    <td className="p-6 text-right">
                      <p className={`font-black ${emp.credit_balance > 0 ? 'text-red-500' : 'text-green-500'}`}>
                        {utilizedCredit}
                      </p>
                      <p className="text-[9px] font-bold text-gray-400 uppercase mt-1">
                        Limit: {maxCredit}
                      </p>
                    </td>
                    
                    <td className="p-6">
                      <div className="flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openLedger(emp)} className="p-2 bg-amber-50 text-amber-600 hover:bg-amber-100 rounded-lg transition-colors" title="View Transaction Ledger">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                        </button>
                        
                        <button onClick={() => handleEdit(emp)} className="p-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors" title="Edit Profile">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                        </button>
                        
                        <button onClick={() => handleArchive('employee', emp.id)} className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors" title="Archive Employee">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredEmployees.length === 0 && (
                <tr>
                  <td colSpan="5" className="p-12 text-center text-gray-400 font-bold uppercase text-xs tracking-widest">
                    {directorySearch ? 'No employees match your search.' : 'No employees found in the directory.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==========================================
          Employee Ledger Modal
      ========================================== */}
      {showLedger && ledgerEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="bg-[#0B356F] p-8 text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="text-2xl font-black">Transaction Ledger</h3>
                <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.2em] mt-1">
                  {ledgerEmployee.first_name ? `${ledgerEmployee.first_name} ${ledgerEmployee.last_name}` : ledgerEmployee.name} • {ledgerEmployee.barcode}
                </p>
              </div>
              <button onClick={() => setShowLedger(false)} className="text-white/60 hover:text-white transition-colors bg-white/10 p-2 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="p-8 flex-1 overflow-y-auto bg-gray-50/50">
              {isLoadingLedger ? (
                <div className="p-10 text-center font-black text-[#0B356F] uppercase tracking-widest animate-pulse">
                  Loading Ledger...
                </div>
              ) : (
                <div className="border border-gray-100 rounded-2xl bg-white overflow-hidden shadow-sm">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-gray-50 text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] border-b border-gray-100">
                        <th className="p-4">Date & Time</th>
                        <th className="p-4">Order ID</th>
                        <th className="p-4">Cashier</th>
                        <th className="p-4 text-right">Method</th>
                        <th className="p-4 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {ledgerData.map(order => (
                        <tr key={order.id} className="hover:bg-blue-50/30 transition-colors">
                          <td className="p-4 text-xs font-bold text-gray-600">{formatDateLocal(order.created_at)}</td>
                          <td className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">#{order.id.toString().padStart(6, '0')}</td>
                          <td className="p-4 text-xs font-bold text-gray-800">@{order.cashier_name || 'System'}</td>
                          <td className="p-4 text-right">
                            <span className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest ${
                              order.status === 'Voided' ? 'bg-red-50 text-red-500 line-through' :
                              order.payment_method === 'Free Meal' ? 'bg-blue-50 text-blue-600' : 'bg-[#C19A27]/10 text-[#C19A27]'
                            }`}>
                              {order.status === 'Voided' ? 'VOID' : order.payment_method}
                            </span>
                          </td>
                          <td className="p-4 text-right font-black text-[#0B356F]">
                            {order.status === 'Voided' ? <span className="text-gray-400 line-through">{formatPrice(order.total_amount)}</span> : formatPrice(order.total_amount)}
                          </td>
                        </tr>
                      ))}
                      {ledgerData.length === 0 && (
                        <tr>
                          <td colSpan="5" className="p-10 text-center text-gray-400 font-bold uppercase text-[10px] tracking-widest">
                            No transactions found for this employee.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default EmployeesTab;