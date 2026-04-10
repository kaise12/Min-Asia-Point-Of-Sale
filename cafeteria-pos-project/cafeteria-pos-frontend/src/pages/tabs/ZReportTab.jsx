import React, { useState, useEffect } from 'react';

function ZReportTab({ authHeaders, formatPrice, formatDate, showMessage }) {
  const API_URL = `http://${window.location.hostname}:5001/api`;

  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState(null);
  const [actualCash, setActualCash] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch the live Z-Report data when the tab opens
  const fetchZReport = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/zreport/generate`, { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setReportData(data);
      } else {
        showMessage('error', 'Failed to generate Z-Report data.');
      }
    } catch (err) {
      showMessage('error', 'Network error reaching the server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchZReport();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!window.confirm("Are you sure you want to close the register and submit this Z-Report?")) return;
    
    setIsSubmitting(true);
    const actualCashCents = Math.round(parseFloat(actualCash || 0) * 100);

    try {
      // 1. Submit to database
      const submitRes = await fetch(`${API_URL}/zreport/submit`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          expected_cash: reportData.expectedCash,
          actual_cash: actualCashCents,
          notes: notes
        })
      });

      if (submitRes.ok) {
        showMessage('success', 'Z-Report submitted and logged successfully.');
        
        // 2. Try to print the physical receipt (Don't block if printer is offline)
        try {
          await fetch(`${API_URL}/hardware/print-zreport`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
              since: formatDate(reportData.since),
              expectedCash: reportData.expectedCash,
              actualCash: actualCashCents,
              variance: actualCashCents - reportData.expectedCash,
              breakdown: reportData.breakdown || [],
              notes: notes
            })
          });
        } catch (printErr) {
          console.warn("Printer offline, but Z-report saved.");
        }

        // Reset the screen for the next day
        setActualCash('');
        setNotes('');
        fetchZReport();
      } else {
        const errData = await submitRes.json();
        showMessage('error', errData.error || 'Failed to submit report.');
      }
    } catch (err) {
      showMessage('error', 'Network error during submission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-20 text-center font-black text-[#0B356F] uppercase tracking-widest animate-pulse">Calculating Drawer...</div>;
  }

  if (!reportData) return null;

  // Calculate Variance dynamically as the user types
  const expectedVal = reportData.expectedCash || 0;
  const actualVal = Math.round(parseFloat(actualCash || 0) * 100);
  const variance = actualVal - expectedVal;
  
  const isShort = variance < 0;
  const isOver = variance > 0;
  const isPerfect = variance === 0 && actualCash !== '';

  return (
    <div className="max-w-4xl mx-auto pb-20">
      <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
        
        {/* HEADER */}
        <div className="bg-[#0B356F] p-10 text-white text-center">
          <h2 className="text-3xl font-black uppercase tracking-tight">End of Day Reconciliation</h2>
          <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.3em] mt-2">
            Drawer & Sales Z-Report
          </p>
          <div className="mt-6 inline-block bg-white/10 px-6 py-2 rounded-full border border-white/20">
            <p className="text-xs font-bold tracking-widest uppercase">Reporting Since: {formatDate(reportData.since)}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-10">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {/* SYSTEM EXPECTATION */}
            <div className="bg-gray-50 rounded-3xl p-8 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-center">
              <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4">System Cash Expected</h4>
              <p className="text-5xl font-black text-[#0B356F] tracking-tighter">
                {formatPrice(reportData.expectedCash)}
              </p>
              <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-4">
                Based on all completed 'Cash' transactions
              </p>
            </div>

            {/* ACTUAL CASH INPUT */}
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-black text-[#C19A27] uppercase tracking-widest mb-3">Actual Cash in Drawer</label>
                <div className="relative">
                  <span className="absolute left-6 top-1/2 -translate-y-1/2 text-2xl font-black text-gray-400">₱</span>
                  <input 
                    required 
                    type="number" 
                    min="0" 
                    step="0.01" 
                    placeholder="0.00"
                    value={actualCash} 
                    onChange={e => setActualCash(e.target.value)}
                    className="w-full border-2 border-gray-200 py-6 pl-14 pr-6 rounded-2xl font-black text-3xl focus:border-[#C19A27] outline-none transition-colors"
                  />
                </div>
              </div>

              {/* VARIANCE DISPLAY */}
              <div className={`p-6 rounded-2xl border-2 flex justify-between items-center transition-colors ${
                actualCash === '' ? 'bg-gray-50 border-gray-100' :
                isPerfect ? 'bg-green-50 border-green-200' :
                isShort ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'
              }`}>
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Variance</span>
                <span className={`text-xl font-black ${
                  actualCash === '' ? 'text-gray-400' :
                  isPerfect ? 'text-green-600' :
                  isShort ? 'text-red-500' : 'text-amber-500'
                }`}>
                  {actualCash === '' ? '---' : formatPrice(variance)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-10">
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Manager Notes / Discrepancy Reason</label>
            <textarea 
              rows="3" 
              placeholder="Explain any shortages or overages here..."
              value={notes} 
              onChange={e => setNotes(e.target.value)}
              className="w-full border-2 border-gray-100 p-5 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors resize-none"
            />
          </div>

          <div className="mt-10 flex gap-4">
            <button 
              type="submit" 
              disabled={isSubmitting || actualCash === ''}
              className="flex-1 bg-[#0B356F] hover:bg-[#082650] text-white py-6 rounded-2xl font-black text-sm uppercase tracking-[0.2em] transition-colors shadow-xl shadow-blue-900/20 active:scale-95 disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-3"
            >
              {isSubmitting ? 'Processing...' : 'Submit Z-Report & Print Slip'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}

export default ZReportTab;