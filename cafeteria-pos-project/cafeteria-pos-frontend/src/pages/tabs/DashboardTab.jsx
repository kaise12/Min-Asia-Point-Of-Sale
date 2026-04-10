import React, { useState, useEffect } from 'react';

function DashboardTab({ authHeaders, formatPrice }) {
  const API_URL = `http://${window.location.hostname}:5001/api`;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // NEW: Chart View State
  const [chartPeriod, setChartPeriod] = useState('Daily'); // 'Daily', 'Weekly', 'Monthly'

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await fetch(`${API_URL}/reports/dashboard`, { headers: authHeaders });
        if (res.ok) setData(await res.json());
      } catch (err) { console.error("Failed to load dashboard"); }
      finally { setLoading(false); }
    };
    fetchDashboard();
  }, [authHeaders, API_URL]);

  if (loading) return <div className="p-20 text-center font-black text-[#0B356F] uppercase tracking-widest animate-pulse">Loading Analytics...</div>;
  if (!data) return null;

  // ==========================================
  // 🚀 ENGINE: DYNAMIC CHART DATA PROCESSOR
  // ==========================================
  const buildChartData = () => {
    const result = [];
    const now = new Date();
    
    if (chartPeriod === 'Daily') {
      // Last 7 Days
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const match = data.trendData.find(t => t.date === dateStr);
        result.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), value: match ? match.total_revenue : 0 });
      }
    } 
    else if (chartPeriod === 'Weekly') {
      // Last 4 Weeks
      for (let i = 3; i >= 0; i--) {
        let weekTotal = 0;
        for (let j = 0; j < 7; j++) {
          const d = new Date(now);
          d.setDate(d.getDate() - (i * 7) - j);
          const dateStr = d.toISOString().split('T')[0];
          const match = data.trendData.find(t => t.date === dateStr);
          if (match) weekTotal += match.total_revenue;
        }
        result.push({ label: `Week ${4-i}`, value: weekTotal });
      }
    }
    else if (chartPeriod === 'Monthly') {
      // Last 6 Months
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthStr = d.toISOString().slice(0, 7); // "YYYY-MM"
        const monthTotal = data.trendData
           .filter(t => t.date.startsWith(monthStr))
           .reduce((sum, t) => sum + t.total_revenue, 0);
        result.push({ label: d.toLocaleDateString('en-US', { month: 'short' }), value: monthTotal });
      }
    }
    return result;
  };

  const chartData = buildChartData();
  const maxChartValue = Math.max(...chartData.map(d => d.value), 1); // Prevent divide by zero

  // Max values for horizontal progress bars
  const maxProductSold = Math.max(...data.topProducts.map(p => p.total_sold), 1);
  const maxCategoryRev = Math.max(...data.categorySales.map(c => c.total_revenue), 1);
  const maxCashierRev = Math.max(...data.cashierSales.map(c => c.total_revenue), 1);

  return (
    <div className="space-y-8 pb-20">
      
      {/* HEADER */}
      <div className="bg-[#0B356F] rounded-[2rem] p-10 text-white flex justify-between items-center shadow-lg">
        <div>
          <h2 className="text-3xl font-black tracking-tight">System Performance</h2>
          <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.3em] mt-2">All-Time Global Metrics</p>
        </div>
        <div className="text-right hidden sm:block">
          <p className="text-5xl font-black">{data.summary.order_count}</p>
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/60 mt-1">Total Transactions</p>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Gross Revenue</p>
            <p className="text-4xl font-black text-[#0B356F] tracking-tighter">{formatPrice(data.summary.total_revenue)}</p>
          </div>
          <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-500 text-2xl shadow-inner">💰</div>
        </div>
        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Estimated Net Profit</p>
            <p className="text-4xl font-black text-green-500 tracking-tighter">{formatPrice(data.summary.net_profit)}</p>
          </div>
          <div className="w-16 h-16 bg-green-50 rounded-2xl flex items-center justify-center text-green-500 text-2xl shadow-inner">📈</div>
        </div>
      </div>

      {/* ==========================================
          ROW 2: INTERACTIVE CHART & TOP CASHIERS
      ========================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* PURE CSS VERTICAL BAR CHART (Takes 2 Columns) */}
        <div className="lg:col-span-2 bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-sm font-black text-[#0B356F] uppercase tracking-widest">Revenue Trend</h3>
            
            {/* Chart Toggles */}
            <div className="flex bg-gray-50 rounded-xl p-1 border border-gray-100">
              {['Daily', 'Weekly', 'Monthly'].map(period => (
                <button
                  key={period}
                  onClick={() => setChartPeriod(period)}
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                    chartPeriod === period ? 'bg-white text-[#0B356F] shadow-sm border border-gray-100' : 'text-gray-400 hover:text-gray-600'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          {/* THE CHART ARENA */}
          <div className="flex-1 flex items-end gap-3 h-56 w-full pt-10">
            {chartData.map((item, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-3 group relative h-full">
                
                {/* Hover Tooltip */}
                <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-black text-white bg-gray-800 px-3 py-1.5 rounded-lg whitespace-nowrap z-10 shadow-lg pointer-events-none">
                  {formatPrice(item.value)}
                </div>

                {/* Vertical Bar */}
                <div className="w-full bg-blue-50/50 rounded-t-xl relative flex-1 overflow-hidden border-b-2 border-gray-100">
                  <div
                    className="absolute bottom-0 w-full bg-[#0B356F] rounded-t-xl transition-all duration-1000 ease-out group-hover:bg-[#C19A27]"
                    style={{ height: `${(item.value / maxChartValue) * 100}%` }}
                  ></div>
                </div>
                
                {/* X-Axis Label */}
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* TOP CASHIERS LIST */}
        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm">
          <h3 className="text-sm font-black text-[#0B356F] uppercase tracking-widest mb-6">Top Cashiers</h3>
          <div className="space-y-5">
            {data.cashierSales.map((cashier, idx) => (
              <div key={idx} className="relative">
                <div className="flex justify-between text-xs font-bold mb-2">
                  <span className="text-gray-800">@{cashier.username}</span>
                  <span className="text-green-600">{formatPrice(cashier.total_revenue)}</span>
                </div>
                {/* CSS PROGRESS BAR */}
                <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-[#C19A27] rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${(cashier.total_revenue / maxCashierRev) * 100}%` }}
                  ></div>
                </div>
              </div>
            ))}
             {data.cashierSales.length === 0 && <p className="text-gray-400 text-xs font-bold text-center py-4">No staff data yet.</p>}
          </div>
        </div>

      </div>

      {/* ==========================================
          ROW 3: PRODUCTS & DEPARTMENTS
      ========================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* TOP PRODUCTS */}
        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm">
          <h3 className="text-sm font-black text-[#0B356F] uppercase tracking-widest mb-6">Top 5 Best Sellers</h3>
          <div className="space-y-5">
            {data.topProducts.map((prod, idx) => (
              <div key={idx} className="relative">
                <div className="flex justify-between text-xs font-bold mb-2">
                  <span className="text-gray-800">{prod.name}</span>
                  <span className="text-gray-500">{prod.total_sold} units</span>
                </div>
                <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-400 rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${(prod.total_sold / maxProductSold) * 100}%` }}
                  ></div>
                </div>
              </div>
            ))}
            {data.topProducts.length === 0 && <p className="text-gray-400 text-xs font-bold text-center py-4">No sales data yet.</p>}
          </div>
        </div>

        {/* CATEGORY SALES */}
        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm">
          <h3 className="text-sm font-black text-[#0B356F] uppercase tracking-widest mb-6">Revenue by Department</h3>
          <div className="space-y-5">
            {data.categorySales.map((cat, idx) => (
              <div key={idx} className="relative">
                <div className="flex justify-between text-xs font-bold mb-2">
                  <span className="text-gray-800">{cat.name || 'Uncategorized'}</span>
                  <span className="text-green-600">{formatPrice(cat.total_revenue)}</span>
                </div>
                <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-purple-400 rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${(cat.total_revenue / maxCategoryRev) * 100}%` }}
                  ></div>
                </div>
              </div>
            ))}
             {data.categorySales.length === 0 && <p className="text-gray-400 text-xs font-bold text-center py-4">No sales data yet.</p>}
          </div>
        </div>

      </div>
    </div>
  );
}

export default DashboardTab;