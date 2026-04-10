import React, { useState, useEffect, useRef } from 'react';

function OrdersTab({ salesData, formatDate, formatPrice, isAdmin, isSuperAdmin, handleVoidOrder, authHeaders }) {
  const API_URL = `http://${window.location.hostname}:5001/api`;

  // ==========================================
  // STATE MANAGEMENT
  // ==========================================
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [empBalances, setEmpBalances] = useState(null); // NEW: Live Employee Balances
                
  // PAGINATION
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // TABLE FILTERS
  const [filters, setFilters] = useState({ customer: '', cashier: '', method: 'All' });
  const [activeFilter, setActiveFilter] = useState(null); // Tracks which dropdown is open
  const filterRef = useRef(null);

  // Close filter dropdowns if clicked outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setActiveFilter(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters]);

  // ==========================================
  // DIGITAL RECEIPT LOGIC
  // ==========================================
  const fetchOrderDetails = async (orderId) => {
    setLoadingDetails(true);
    setEmpBalances(null); // Reset previous balances
    try {
      const res = await fetch(`${API_URL}/orders/${orderId}`, { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setOrderDetails(data);

        // NEW: If this order belongs to an employee, fetch their LIVE balances instantly!
        if (data.employee_id) {
           const empRes = await fetch(`${API_URL}/employees`, { headers: authHeaders });
           if (empRes.ok) {
             const employees = await empRes.json();
             const emp = employees.find(e => e.id === data.employee_id);
             if (emp) {
               setEmpBalances({ credit: emp.credit_balance, freeMeal: emp.free_meal_balance });
             }
           }
        }
      }
    } catch (err) {
      console.error("Failed to load receipt details:", err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handlePrintReceipt = async () => {
    if (!orderDetails) return;
    try {
      await fetch(`${API_URL}/hardware/print-receipt`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          orderId: orderDetails.id,
          totalAmount: orderDetails.total_amount,
          paymentMethod: orderDetails.payment_method,
          items: orderDetails.items
        })
      });
    } catch (err) {
      console.error("Print failed:", err);
    }
  };

  // ==========================================
  // FILTERING & PAGINATION LOGIC
  // ==========================================
  const filteredOrders = (salesData?.recentOrders || []).filter(order => {
    const matchCustomer = order.employee_name ? order.employee_name.toLowerCase().includes(filters.customer.toLowerCase()) : (filters.customer === '' || 'walk-in'.includes(filters.customer.toLowerCase()));
    const matchCashier = order.cashier_name ? order.cashier_name.toLowerCase().includes(filters.cashier.toLowerCase()) : true;
    const matchMethod = filters.method === 'All' || order.payment_method === filters.method;
    return matchCustomer && matchCashier && matchMethod;
  });

  const totalPages = Math.ceil(filteredOrders.length / ITEMS_PER_PAGE) || 1;
  const paginatedOrders = filteredOrders.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="pb-20">
      
      {/* MAIN DATA GRID */}
      <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-visible flex flex-col min-h-[600px]">
        
        <div className="p-8 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center shrink-0 rounded-t-[2.5rem]">
          <div>
            <h3 className="text-xl font-black text-[#0B356F]">Transaction Ledger</h3>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
              Showing {filteredOrders.length} Records
            </p>
          </div>
          
          {/* Active Filter Indicators */}
          <div className="flex gap-2">
             {filters.customer && <span className="bg-blue-50 text-blue-600 text-[9px] font-black px-3 py-1.5 rounded-lg uppercase tracking-widest border border-blue-100">Cust: {filters.customer} <button onClick={() => setFilters({...filters, customer: ''})} className="ml-2 hover:text-red-500">×</button></span>}
             {filters.cashier && <span className="bg-purple-50 text-purple-600 text-[9px] font-black px-3 py-1.5 rounded-lg uppercase tracking-widest border border-purple-100">Cashier: {filters.cashier} <button onClick={() => setFilters({...filters, cashier: ''})} className="ml-2 hover:text-red-500">×</button></span>}
             {filters.method !== 'All' && <span className="bg-amber-50 text-amber-600 text-[9px] font-black px-3 py-1.5 rounded-lg uppercase tracking-widest border border-amber-100">Type: {filters.method} <button onClick={() => setFilters({...filters, method: 'All'})} className="ml-2 hover:text-red-500">×</button></span>}
          </div>
        </div>

        <div className="flex-1 overflow-visible relative">
          <table className="w-full text-left" ref={filterRef}>
            <thead>
              <tr className="bg-white text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] border-b-2 border-gray-100">
                <th className="p-6 w-32">Order ID</th>
                <th className="p-6">Date & Time</th>
                
                {/* 🔽 CUSTOMER FILTER HEADER */}
                <th className="p-6 relative">
                  <button onClick={() => setActiveFilter(activeFilter === 'customer' ? null : 'customer')} className="flex items-center gap-2 hover:text-[#0B356F] transition-colors focus:outline-none">
                    Customer
                    <svg className={`w-3 h-3 transition-transform ${activeFilter === 'customer' ? 'rotate-180 text-[#0B356F]' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                  </button>
                  {activeFilter === 'customer' && (
                    <div className="absolute top-full left-4 mt-2 bg-white shadow-2xl border border-gray-100 rounded-xl p-4 z-50 w-56 animate-fade-in">
                      <input 
                        type="text" autoFocus placeholder="Search name..."
                        value={filters.customer} onChange={(e) => setFilters({...filters, customer: e.target.value})}
                        className="w-full bg-gray-50 border-2 border-gray-100 px-3 py-2 rounded-lg text-xs font-bold text-gray-800 outline-none focus:border-[#0B356F]"
                      />
                    </div>
                  )}
                </th>

                {/* 🔽 CASHIER FILTER HEADER */}
                <th className="p-6 relative">
                  <button onClick={() => setActiveFilter(activeFilter === 'cashier' ? null : 'cashier')} className="flex items-center gap-2 hover:text-[#0B356F] transition-colors focus:outline-none">
                    Processed By
                    <svg className={`w-3 h-3 transition-transform ${activeFilter === 'cashier' ? 'rotate-180 text-[#0B356F]' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                  </button>
                  {activeFilter === 'cashier' && (
                    <div className="absolute top-full left-4 mt-2 bg-white shadow-2xl border border-gray-100 rounded-xl p-4 z-50 w-48 animate-fade-in">
                       <input 
                        type="text" autoFocus placeholder="Cashier username..."
                        value={filters.cashier} onChange={(e) => setFilters({...filters, cashier: e.target.value})}
                        className="w-full bg-gray-50 border-2 border-gray-100 px-3 py-2 rounded-lg text-xs font-bold text-gray-800 outline-none focus:border-[#0B356F]"
                      />
                    </div>
                  )}
                </th>

                {/* 🔽 AMOUNT / METHOD FILTER HEADER */}
                <th className="p-6 relative text-right">
                  <div className="flex justify-end">
                    <button onClick={() => setActiveFilter(activeFilter === 'method' ? null : 'method')} className="flex items-center gap-2 hover:text-[#0B356F] transition-colors focus:outline-none">
                      Amount
                      <svg className={`w-3 h-3 transition-transform ${activeFilter === 'method' ? 'rotate-180 text-[#0B356F]' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                    </button>
                  </div>
                  {activeFilter === 'method' && (
                    <div className="absolute top-full right-4 mt-2 bg-white shadow-2xl border border-gray-100 rounded-xl p-2 z-50 w-40 animate-fade-in flex flex-col gap-1 text-left">
                      {['All', 'Cash', 'Credit', 'Free Meal'].map(method => (
                         <button 
                           key={method}
                           onClick={() => { setFilters({...filters, method}); setActiveFilter(null); }}
                           className={`px-4 py-3 rounded-lg text-xs font-black uppercase tracking-widest text-left transition-colors ${filters.method === method ? 'bg-[#0B356F] text-white' : 'hover:bg-gray-50 text-gray-600'}`}
                         >
                           {method}
                         </button>
                      ))}
                    </div>
                  )}
                </th>
                
                <th className="p-6 text-center">Status</th>
                <th className="p-6 text-right w-32">Action</th>
              </tr>
            </thead>
            
            <tbody className="divide-y divide-gray-50">
              {paginatedOrders.map(order => (
                <tr key={order.id} className={`hover:bg-blue-50/30 transition-colors ${order.status === 'Voided' ? 'opacity-50 grayscale' : ''}`}>
                  <td className="p-6 font-mono font-black text-[#0B356F]">#{order.id}</td>
                  <td className="p-6">
                    <p className="font-bold text-gray-800 text-sm">{formatDate(order.created_at).split(',')[0]}</p>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-0.5">{formatDate(order.created_at).split(',')[1]}</p>
                  </td>
                  <td className="p-6 font-black text-gray-900 text-sm">
                    {order.employee_name || 'Walk-in Customer'}
                  </td>
                  <td className="p-6">
                    <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest">
                      @{order.cashier_name}
                    </span>
                  </td>
                  <td className="p-6 text-right">
                    <p className="font-black text-lg text-gray-900 tracking-tighter">{formatPrice(order.total_amount)}</p>
                    <p className={`text-[9px] font-black uppercase tracking-widest mt-0.5 ${
                      order.payment_method === 'Cash' ? 'text-green-500' : 
                      order.payment_method === 'Credit' ? 'text-blue-500' : 'text-[#C19A27]'
                    }`}>
                      {order.payment_method}
                    </p>
                  </td>
                  <td className="p-6 text-center">
                     <span className={`px-3 py-1 rounded text-[9px] font-black uppercase tracking-widest ${
                        order.status === 'Voided' ? 'bg-red-50 text-red-500 border border-red-100' : 'bg-green-50 text-green-600 border border-green-100'
                     }`}>
                       {order.status}
                     </span>
                  </td>
                  <td className="p-6 text-right">
                    <button 
                      onClick={() => { setSelectedOrder(order); fetchOrderDetails(order.id); }}
                      className="px-4 py-2 bg-white border border-gray-200 hover:border-[#0B356F] text-[#0B356F] rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors shadow-sm"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
              
              {paginatedOrders.length === 0 && (
                <tr>
                  <td colSpan="7" className="p-16 text-center text-gray-400 font-bold uppercase text-xs tracking-widest">
                    No transactions found matching those filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION CONTROLS */}
        {filteredOrders.length > ITEMS_PER_PAGE && (
          <div className="p-6 border-t border-gray-100 bg-white flex items-center justify-between shrink-0 rounded-b-[2.5rem]">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest hidden sm:block">
              Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredOrders.length)} of {filteredOrders.length}
            </p>
            
            <div className="flex items-center gap-4 w-full sm:w-auto justify-center">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 bg-gray-50 text-gray-600 rounded-lg font-black text-[10px] uppercase tracking-widest hover:bg-[#0B356F] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              
              <span className="text-xs font-black text-[#0B356F]">
                Page {currentPage} of {totalPages}
              </span>

              <button 
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-4 py-2 bg-gray-50 text-gray-600 rounded-lg font-black text-[10px] uppercase tracking-widest hover:bg-[#0B356F] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==========================================
          DIGITAL RECEIPT MODAL (View Details)
      ========================================== */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden flex flex-col transform transition-all">
            
            <div className="bg-[#0B356F] p-6 text-white flex justify-between items-center relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl -mr-10 -mt-10"></div>
              <div className="relative z-10">
                <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.3em] mb-1">Digital Receipt</p>
                <h3 className="text-2xl font-black font-mono">Order #{selectedOrder.id}</h3>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-white/60 hover:text-white transition-colors p-2 bg-white/10 hover:bg-white/20 rounded-xl relative z-10">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="p-8 flex-1 overflow-y-auto bg-gray-50/50">
              {loadingDetails || !orderDetails ? (
                <div className="py-20 flex flex-col items-center justify-center text-[#0B356F]">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-4 border-[#0B356F] mb-4"></div>
                  <p className="font-black uppercase tracking-widest text-[10px]">Retrieving Ledger...</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3 mb-8">
                    <div className="flex justify-between text-xs border-b border-gray-200/50 pb-3">
                      <span className="font-bold text-gray-400 uppercase tracking-widest text-[9px]">Date</span>
                      <span className="font-black text-gray-800">{formatDate(orderDetails.created_at)}</span>
                    </div>
                    <div className="flex justify-between text-xs border-b border-gray-200/50 pb-3">
                      <span className="font-bold text-gray-400 uppercase tracking-widest text-[9px]">Customer</span>
                      <span className="font-black text-[#0B356F]">{orderDetails.employee_name || 'Walk-in'}</span>
                    </div>
                    <div className="flex justify-between text-xs border-b border-gray-200/50 pb-3">
                      <span className="font-bold text-gray-400 uppercase tracking-widest text-[9px]">Cashier</span>
                      <span className="font-black text-gray-800">@{orderDetails.cashier_name}</span>
                    </div>
                    <div className="flex justify-between text-xs pb-1">
                      <span className="font-bold text-gray-400 uppercase tracking-widest text-[9px]">Payment</span>
                      <span className="font-black text-[#C19A27] uppercase tracking-widest">{orderDetails.payment_method}</span>
                    </div>
                  </div>

                  <div className="bg-white border-2 border-dashed border-gray-200 rounded-2xl p-6 mb-6">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4 text-center">Purchased Items</h4>
                    <div className="space-y-4">
                      {orderDetails.items.map(item => (
                        <div key={item.id} className="flex justify-between items-center group">
                          <div className="flex items-center gap-3">
                            <span className="bg-gray-100 text-gray-600 text-xs font-black w-6 h-6 rounded flex items-center justify-center">{item.quantity}</span>
                            <span className="font-bold text-gray-800 text-sm group-hover:text-[#0B356F] transition-colors">{item.name}</span>
                          </div>
                          <span className="font-black text-gray-900">{formatPrice(item.price_at_sale * item.quantity)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-between items-end mb-4">
                     <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Total Amount</span>
                     <span className="text-3xl font-black text-[#0B356F] tracking-tighter">{formatPrice(orderDetails.total_amount)}</span>
                  </div>

                  {/* ==========================================
                      NEW: LIVE EMPLOYEE BALANCES DISPLAY
                  ========================================== */}
                  {empBalances && (
                    <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-5 mt-2 shadow-inner">
                       <p className="text-[9px] font-black text-[#0B356F] uppercase tracking-[0.2em] mb-3 text-center opacity-70">Post-Purchase Account Status</p>
                       <div className="space-y-2">
                         <div className="flex justify-between items-center text-xs">
                           <span className="font-bold text-gray-600 uppercase tracking-widest text-[10px]">Current Credit Used</span>
                           <span className="font-black text-red-500">{formatPrice(empBalances.credit)}</span>
                         </div>
                         <div className="flex justify-between items-center text-xs">
                           <span className="font-bold text-gray-600 uppercase tracking-widest text-[10px]">Free Meal Remaining</span>
                           <span className="font-black text-blue-500">{formatPrice(empBalances.freeMeal)}</span>
                         </div>
                       </div>
                    </div>
                  )}

                  {orderDetails.status === 'Voided' && (
                    <div className="mt-6 bg-red-50 text-red-600 p-4 rounded-xl text-center border-2 border-red-200 border-dashed">
                      <p className="font-black uppercase tracking-widest text-lg">VOIDED</p>
                      <p className="text-[10px] font-bold mt-1">This transaction has been reversed.</p>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="p-6 bg-white border-t border-gray-100 flex gap-3">
              <button 
                onClick={handlePrintReceipt} disabled={loadingDetails || orderDetails?.status === 'Voided'}
                className="flex-1 bg-gray-50 hover:bg-[#0B356F] hover:text-white text-gray-800 py-4 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border border-gray-200 disabled:opacity-50 disabled:hover:bg-gray-50 disabled:hover:text-gray-800"
              >
                Print Receipt
              </button>
              
              {(isAdmin || isSuperAdmin) && orderDetails?.status !== 'Voided' && !loadingDetails && (
                <button 
                  onClick={() => {
                    if(window.confirm(`WARNING: Void Order #${selectedOrder.id}? This will reverse the stock and refund any meal/credit balances used.`)) {
                      handleVoidOrder(selectedOrder.id);
                      setSelectedOrder(null);
                    }
                  }}
                  className="px-6 bg-red-50 hover:bg-red-500 text-red-600 hover:text-white border border-red-100 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all"
                >
                  Void
                </button>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default OrdersTab;