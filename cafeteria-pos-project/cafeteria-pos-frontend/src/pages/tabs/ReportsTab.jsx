import React, { useState } from 'react';

function ReportsTab({ authHeaders, showMessage }) {
  const API_URL = `http://${window.location.hostname}:5001/api`;

  // Default to the last 15 days
  const today = new Date().toISOString().split('T')[0];
  const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [startDate, setStartDate] = useState(fifteenDaysAgo);
  const [endDate, setEndDate] = useState(today);
  const [isExporting, setIsExporting] = useState(false);

  // ==========================================
  // NEW: RESET CREDIT STATES
  // ==========================================
  const [showResetModal, setShowResetModal] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // 🚀 AUTOMATIC JSON TO EXCEL (CSV) CONVERTER 
  const downloadCSV = (data, filename) => {
    const headers = Object.keys(data[0]).join(',');
    const rows = data.map(obj => 
      Object.values(obj).map(val => `"${val !== null ? val : ''}"`).join(',')
    ).join('\n');
    
    const csv = `${headers}\n${rows}`;
    const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8' }); 
    const url = window.URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `${filename}.csv`); 
    a.style.display = 'none';
    
    document.body.appendChild(a); 
    a.click();
    document.body.removeChild(a);
    
    setTimeout(() => window.URL.revokeObjectURL(url), 1000); 
  };

  // 🚀 NATIVE JSON DOWNLOADER
  const downloadJSON = (data, filename) => {
    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `${filename}.json`);
    a.style.display = 'none';
    
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  };

  // Master handler that routes to the correct file format
  const handleExport = async (endpoint, filename, format = 'csv') => {
    setIsExporting(true);
    try {
      const separator = endpoint.includes('?') ? '&' : '?';
      const fetchUrl = `${API_URL}${endpoint}${separator}start=${startDate}&end=${endDate}`;
      
      const res = await fetch(fetchUrl, { headers: authHeaders });
      
      if (res.ok) {
        const data = await res.json();
        
        const isEmptyArray = Array.isArray(data) && data.length === 0;
        const isEmptyJSON = data.records && data.records.length === 0;

        if (!data || isEmptyArray || isEmptyJSON) {
          showMessage('error', `No data found for this date range.`);
          return; 
        }
        
        if (format === 'json') {
          downloadJSON(data, `${filename}_${startDate}_to_${endDate}`);
        } else {
          downloadCSV(data, `${filename}_${startDate}_to_${endDate}`);
        }
        
        showMessage('success', `${filename.replace(/_/g, ' ')} downloaded successfully!`);
      } else {
        showMessage('error', 'Failed to generate export.');
      }
    } catch (err) {
      showMessage('error', 'Network error during export.');
    } finally {
      setIsExporting(false);
    }
  };

  // ==========================================
  // NEW: RESET CREDITS API HANDLER
  // ==========================================
  const executeCreditReset = async () => {
    setIsResetting(true);
    try {
      const res = await fetch(`${API_URL}/settings/reset-credits`, {
        method: 'POST',
        headers: authHeaders
      });

      if (res.ok) {
        showMessage('success', 'All employee credit balances have been reset to zero.');
        setShowResetModal(false);
      } else {
        const data = await res.json();
        showMessage('error', data.error || 'Failed to reset credits. You may lack permissions.');
      }
    } catch (err) {
      showMessage('error', 'Network error while attempting to reset credits.');
    } finally {
      setIsResetting(false);
    }
  };

  // Reusable Card Component
  const ExportCard = ({ title, desc, icon, endpoint, filename, format, color }) => (
    <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
      <div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl mb-6 shadow-inner ${color}`}>
          {icon}
        </div>
        <h3 className="text-lg font-black text-gray-900 mb-2">{title}</h3>
        <p className="text-xs font-bold text-gray-400 leading-relaxed mb-8">{desc}</p>
      </div>
      <button 
        onClick={() => handleExport(endpoint, filename, format)} 
        disabled={isExporting}
        className="w-full bg-gray-50 hover:bg-[#0B356F] hover:text-white text-gray-800 border-2 border-gray-100 py-4 rounded-xl font-black text-[10px] uppercase tracking-widest transition-colors disabled:opacity-50"
      >
        Download {format.toUpperCase()}
      </button>
    </div>
  );

  return (
    <div className="pb-20 max-w-6xl mx-auto relative">
      
      {/* GLOBAL DATE PICKER */}
      <div className="bg-white rounded-[2rem] p-8 border border-gray-100 shadow-sm mb-8 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div>
          <h3 className="text-xl font-black text-[#0B356F]">Export Utilities</h3>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Select Period for all reports</p>
        </div>
        <div className="flex items-center gap-4 bg-gray-50 p-2 rounded-2xl border border-gray-100">
          <input 
            type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
            className="bg-transparent border-none font-bold text-sm text-gray-700 outline-none p-2 cursor-pointer"
          />
          <span className="text-gray-300 font-black">TO</span>
          <input 
            type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
            className="bg-transparent border-none font-bold text-sm text-gray-700 outline-none p-2 cursor-pointer"
          />
        </div>
      </div>

      {/* EXPORT CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
        <ExportCard 
          title="Payroll Deductions" 
          desc="List of all Staff 'Internal Credit' transactions grouped by employee for HR deduction."
          icon="💳" color="bg-blue-50 text-blue-500"
          endpoint="/reports/payroll-export"
          filename="Payroll_Deductions"
          format="json"
        />
        <ExportCard 
          title="Master Sales Log" 
          desc="A raw, chronological list of every single transaction processed through the POS."
          icon="📝" color="bg-amber-50 text-amber-500"
          endpoint="/reports/sales-export?type=master"
          filename="Master_Sales_Log"
          format="csv"
        />
        <ExportCard 
          title="Sales by Product" 
          desc="Total quantities sold and revenue generated, grouped by individual menu items."
          icon="🍽️" color="bg-green-50 text-green-500"
          endpoint="/reports/sales-export?type=product"
          filename="Product_Performance"
          format="csv"
        />
        <ExportCard 
          title="Sales by Cashier" 
          desc="Performance metrics showing how many transactions each staff member processed."
          icon="👤" color="bg-purple-50 text-purple-500"
          endpoint="/reports/sales-export?type=cashier"
          filename="Cashier_Performance"
          format="csv"
        />
        <ExportCard 
          title="Inventory Movements" 
          desc="Complete audit log of all Stock IN, OUT, and TRANSFERS for transparency and checking."
          icon="📦" color="bg-indigo-50 text-indigo-500"
          endpoint="/reports/sales-export?type=inventory"
          filename="Inventory_Movement_Log"
          format="csv"
        />
      </div>

      {/* ==========================================
          NEW: GLOBAL HR ACTIONS (DANGER ZONE)
      ========================================== */}
      <div className="bg-red-50/50 border-2 border-red-100 border-dashed rounded-[2rem] p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div>
          <h3 className="text-lg font-black text-red-600 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            Global HR Actions
          </h3>
          <p className="text-xs font-bold text-red-400 mt-2 max-w-lg">
            Use this utility after completing your 15th/30th payroll exports to prepare the system for the next pay period.
          </p>
        </div>
        
        <button 
          onClick={() => setShowResetModal(true)}
          className="bg-white hover:bg-red-50 text-red-500 border-2 border-red-200 py-4 px-8 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-sm active:scale-95 whitespace-nowrap"
        >
          Reset All Employee Credits
        </button>
      </div>

      {/* ==========================================
          NEW: SAFETY CONFIRMATION MODAL
      ========================================== */}
      {showResetModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden flex flex-col transform transition-all animate-fade-in">
            
            <div className="bg-red-500 p-8 text-white text-center">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                 <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
              <h3 className="text-2xl font-black">Irreversible Action</h3>
              <p className="text-[10px] text-red-100 font-bold uppercase tracking-[0.2em] mt-2">Payroll Slate Wipe</p>
            </div>

            <div className="p-8 bg-gray-50/50">
              <p className="text-sm font-bold text-gray-700 text-center leading-relaxed mb-8">
                Are you absolutely sure you want to reset <span className="text-red-500 font-black">ALL</span> employee credit balances to zero? 
                <br/><br/>
                Please ensure you have successfully downloaded the <strong className="text-gray-900">Payroll Deductions JSON</strong> report before continuing.
              </p>

              <div className="flex gap-3">
                <button 
                  onClick={() => setShowResetModal(false)} disabled={isResetting}
                  className="flex-1 px-6 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl font-black text-[10px] uppercase tracking-widest transition-colors disabled:opacity-50"
                >
                  Cancel & Go Back
                </button>
                <button 
                  onClick={executeCreditReset} disabled={isResetting}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white py-4 rounded-xl font-black text-[10px] uppercase tracking-widest transition-colors shadow-lg active:scale-95 disabled:opacity-50"
                >
                  {isResetting ? 'Wiping...' : 'Yes, Reset Credits'}
                </button>
              </div>
            </div>
            
          </div>
        </div>
      )}

    </div>
  );
}

export default ReportsTab;