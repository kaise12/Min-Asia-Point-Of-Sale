import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store';

function POS() {
  const navigate = useNavigate();
  
  // 1. AUTH & PERMISSIONS
  const { user, token, logout } = useAuthStore();

  const hasAdminAccess = 
    user?.role === 'SuperAdmin' || 
    user?.role === 'Admin' || 
    user?.perm_manage_menu === 1 || 
    user?.perm_edit_employee === 1 || 
    user?.perm_view_transactions === 1 || 
    user?.perm_view_reports === 1;

  // 2. NETWORK CONFIGURATION
  const API_URL = `http://${window.location.hostname}:5001/api`;
  const authHeaders = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

  // 3. UI & DATA STATES
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [cart, setCart] = useState([]);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [customAlert, setCustomAlert] = useState({ show: false, type: '', message: '' });

  // 4. MODAL STATES
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');
  const [employeeResults, setEmployeeResults] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  
  // 🚀 NEW: SUCCESS MODAL STATE
  const [completedOrder, setCompletedOrder] = useState(null);

  // 5. HELPER FUNCTIONS
  const formatPrice = (cents) => `₱${((cents || 0) / 100).toFixed(2)}`;
  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const showSleekAlert = (type, message) => {
    setCustomAlert({ show: true, type, message });
    setTimeout(() => setCustomAlert({ show: false, type: '', message: '' }), 3500);
  };

  // 6. FETCH INITIAL DATA
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [catsRes, prodsRes] = await Promise.all([
          fetch(`${API_URL}/categories`, { headers: authHeaders }),
          fetch(`${API_URL}/menu`, { headers: authHeaders })
        ]);
        if (catsRes.ok) setCategories(await catsRes.json());
        if (prodsRes.ok) setProducts(await prodsRes.json());
      } catch (err) {
        console.error("Failed to load POS data:", err);
      }
    };
    if (token) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // 7. CART LOGIC
  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const updateQuantity = (id, delta) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = item.quantity + delta;
        return newQty > 0 ? { ...item, quantity: newQty } : item;
      }
      return item;
    }));
  };

  const removeFromCart = (id) => setCart(prev => prev.filter(item => item.id !== id));

  // ==========================================
  // 🚀 HARDWARE BARCODE LISTENER
  // ==========================================
  useEffect(() => {
    let barcodeBuffer = '';
    let scanTimeout = null;

    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'Enter') {
        // If the scanner fired, it processed a barcode
        if (barcodeBuffer.length > 2) {
          e.preventDefault();
          const scannedProduct = products.find(p => p.sku === barcodeBuffer);
          
          if (scannedProduct) {
            if (scannedProduct.stock_quantity > 0) {
              addToCart(scannedProduct);
              showSleekAlert('success', `Scanned: ${scannedProduct.name}`);
              // If a new item is scanned, auto-close the success modal if it was left open!
              if (completedOrder) setCompletedOrder(null); 
            } else {
              showSleekAlert('error', `Out of Stock: ${scannedProduct.name}`);
            }
          } else {
            showSleekAlert('error', `Unknown Barcode: ${barcodeBuffer}`);
          }
        }
        barcodeBuffer = ''; 
      } else if (e.key.length === 1) { 
        barcodeBuffer += e.key;
        clearTimeout(scanTimeout);
        scanTimeout = setTimeout(() => { barcodeBuffer = ''; }, 100); 
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(scanTimeout);
    };
  }, [products, completedOrder]); 

  // ==========================================
  // 🚀 CHECKOUT KEYBOARD SHORTCUTS
  // ==========================================
  useEffect(() => {
    const handleHotkeys = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      // ENTER: Auto-dismiss the Success Modal
      if (e.key === 'Enter' && completedOrder) {
        e.preventDefault();
        setCompletedOrder(null);
        return;
      }

      // ALT + 1 : Fast Cash Pay
      if (e.altKey && e.key === '1') {
        e.preventDefault();
        if (cart.length > 0 && !isCheckingOut && !showEmployeeModal && !completedOrder) {
          handleCheckout('Cash');
        }
      }
      
      // ALT + 2 : Open Staff Account Modal
      if (e.altKey && e.key === '2') {
        e.preventDefault();
        if (cart.length > 0 && !isCheckingOut && !showEmployeeModal && !completedOrder) {
          setShowEmployeeModal(true);
        }
      }
    };

    window.addEventListener('keydown', handleHotkeys);
    return () => window.removeEventListener('keydown', handleHotkeys);
  }, [cart, isCheckingOut, showEmployeeModal, completedOrder]); 

  // 8. EMPLOYEE SEARCH LOGIC
  const handleEmployeeSearch = async (e) => {
    const query = e.target.value;
    setEmployeeSearchQuery(query);
    
    if (query.length < 2) {
      setEmployeeResults([]);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/employees/search?q=${query}`, { headers: authHeaders });
      if (res.ok) setEmployeeResults(await res.json());
    } catch (err) { console.error("Search failed:", err); }
  };

  // ==========================================
  // 🚀 MASTER CHECKOUT LOGIC (Updated for Modal)
  // ==========================================
  const handleCheckout = async (paymentMethod) => {
    if (cart.length === 0) return;
    setIsCheckingOut(true);

    const savedTotal = cartTotal;
    const savedCart = [...cart]; // Snapshot the cart before clearing it

    const payload = {
      cart: cart,
      employeeId: selectedEmployee ? selectedEmployee.id : null,
      paymentDetails: { method: paymentMethod }
    };

    try {
      const res = await fetch(`${API_URL}/checkout`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok) {
        // TRIGGER SUCCESS MODAL WITH SNAPSHOT DATA
        setCompletedOrder({
          orderId: data.orderId || 'SYS', 
          totalAmount: savedTotal,
          paymentMethod: paymentMethod,
          items: savedCart
        });
        
        // Reset everything else in the background instantly
        setCart([]);
        setSelectedEmployee(null);
        setShowEmployeeModal(false);
        setEmployeeSearchQuery('');
        setEmployeeResults([]);
      } else {
        showSleekAlert('error', `Checkout Failed: ${data.error}`);
      }
    } catch (err) {
      showSleekAlert('error', `Critical UI Error: ${err.message}`);
    } finally {
      setIsCheckingOut(false);
    }
  };

  // ==========================================
  // 🚀 PRINT RECEIPT LOGIC
  // ==========================================
  const handlePrintReceipt = async () => {
    if (!completedOrder) return;
    try {
      await fetch(`${API_URL}/hardware/print-receipt`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          orderId: completedOrder.orderId,
          totalAmount: completedOrder.totalAmount,
          paymentMethod: completedOrder.paymentMethod,
          items: completedOrder.items
        })
      });
      showSleekAlert('success', 'Receipt sent to printer.');
    } catch (err) {
      showSleekAlert('error', 'Printer connection failed.');
    }
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  const filteredProducts = products.filter(p => {
    const matchesCat = activeCategory === 'All' || p.category_id === activeCategory;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="flex h-screen bg-[#F4F7FE] text-gray-800 font-sans overflow-hidden relative">
      
      {/* CUSTOM ALERT TOAST UI */}
      {customAlert.show && (
        <div className="fixed top-8 left-1/2 transform -translate-x-1/2 z-[100] animate-bounce">
          <div className={`px-6 py-4 rounded-2xl shadow-2xl border-2 flex items-center gap-4 bg-white ${
            customAlert.type === 'success' ? 'border-green-400' : 'border-red-400'
          }`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-black shadow-inner ${
              customAlert.type === 'success' ? 'bg-green-500' : 'bg-red-500'
            }`}>
              {customAlert.type === 'success' ? '✓' : '!'}
            </div>
            <p className={`font-black text-sm uppercase tracking-widest ${
              customAlert.type === 'success' ? 'text-green-600' : 'text-red-600'
            }`}>
              {customAlert.message}
            </p>
          </div>
        </div>
      )}

      {/* LEFT AREA: Main POS & Menu Grid */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        
        <header className="bg-white px-8 py-5 flex items-center justify-between border-b border-gray-200 shadow-sm shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center p-1 shadow-md border border-gray-100">
              <img src="/MinAsiaLogo.png" alt="Min Asia Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="text-xl font-black text-[#0B356F] tracking-tight leading-none">MIN ASIA POS</h1>
              <div className="flex items-center gap-2 mt-1">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <p className="text-[9px] font-bold text-[#C19A27] uppercase tracking-[0.2em]">Scanner Ready</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <input 
              type="text" placeholder="Search menu..."
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="bg-gray-100 border-none px-6 py-3 rounded-full text-sm font-bold w-64 focus:ring-2 focus:ring-[#0B356F] outline-none transition-all"
            />
            {hasAdminAccess && (
              <button 
                onClick={() => navigate('/admin')} 
                className="bg-[#C19A27] hover:bg-[#a38221] text-white px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest shadow-md transition-all active:scale-95"
              >
                Management
              </button>
            )}
            <button 
              onClick={handleLogout} 
              className="bg-red-50 hover:bg-red-100 text-red-500 px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest transition-all active:scale-95 border border-red-100"
            >
              Lock
            </button>
          </div>
        </header>

        <div className="px-8 py-4 flex gap-3 overflow-x-auto hide-scrollbar shrink-0">
          <button 
            onClick={() => setActiveCategory('All')}
            className={`px-6 py-3 rounded-full font-black text-[10px] uppercase tracking-widest whitespace-nowrap transition-all ${
              activeCategory === 'All' ? 'bg-[#0B356F] text-white shadow-md' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            All Items
          </button>
          {categories.map(cat => (
            <button 
              key={cat.id} onClick={() => setActiveCategory(cat.id)}
              className={`px-6 py-3 rounded-full font-black text-[10px] uppercase tracking-widest whitespace-nowrap transition-all ${
                activeCategory === cat.id ? 'bg-[#0B356F] text-white shadow-md' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-8 pt-2">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {filteredProducts.map(product => (
              <button 
                key={product.id} onClick={() => addToCart(product)}
                disabled={product.stock_quantity <= 0}
                className={`bg-white p-4 rounded-2xl border flex flex-col items-center justify-center text-center transition-all shadow-sm group hover:border-[#C19A27] hover:shadow-md active:scale-95 h-36 relative overflow-hidden ${
                  product.stock_quantity <= 0 ? 'opacity-50 grayscale cursor-not-allowed border-gray-100' : 'border-gray-100'
                }`}
              >
                {product.stock_quantity <= 0 && (
                  <div className="absolute top-0 left-0 right-0 bg-red-500 text-white text-[9px] font-black uppercase tracking-widest py-1 z-10">
                    Out of Stock
                  </div>
                )}
                <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">🍽️</span>
                <p className="font-black text-sm text-gray-800 leading-tight line-clamp-2">{product.name}</p>
                <p className="text-[#0B356F] font-black mt-2">{formatPrice(product.price)}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT AREA: Cart & Checkout Sidebar */}
      <div className="w-96 bg-white border-l border-gray-200 shadow-2xl flex flex-col z-10 shrink-0">
        
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Current Cashier</p>
            <p className="font-black text-[#0B356F]">@{user?.username}</p>
          </div>
          <div className="w-10 h-10 bg-[#0B356F]/10 text-[#0B356F] rounded-xl flex items-center justify-center font-black">
            {user?.username?.[0]?.toUpperCase()}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50/30">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-50">
              <span className="text-6xl mb-4">🛒</span>
              <p className="font-black text-sm uppercase tracking-widest">Cart is empty</p>
              <p className="text-[10px] font-bold mt-2">Scan a barcode to begin</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-3">
                <div className="flex justify-between items-start">
                  <p className="font-black text-sm text-gray-800 leading-tight pr-4">{item.name}</p>
                  <button onClick={() => removeFromCart(item.id)} className="text-gray-300 hover:text-red-500 transition-colors">✖</button>
                </div>
                <div className="flex justify-between items-center">
                  <p className="font-black text-[#0B356F]">{formatPrice(item.price * item.quantity)}</p>
                  <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-1 border border-gray-100">
                    <button onClick={() => updateQuantity(item.id, -1)} className="w-6 h-6 rounded-lg bg-white shadow-sm flex items-center justify-center font-black hover:bg-gray-100 text-red-500">-</button>
                    <span className="font-black text-sm w-4 text-center">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.id, 1)} className="w-6 h-6 rounded-lg bg-[#0B356F] text-white shadow-sm flex items-center justify-center font-black hover:bg-[#082650]">+</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-6 bg-white border-t border-gray-100 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.05)]">
          <div className="flex justify-between items-end mb-6">
            <span className="font-black text-gray-400 uppercase tracking-widest text-xs">Total Amount</span>
            <span className="font-black text-4xl text-[#0B356F] tracking-tighter">{formatPrice(cartTotal)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button 
              onClick={() => handleCheckout('Cash')} 
              disabled={cart.length === 0 || isCheckingOut || completedOrder}
              className="bg-green-500 hover:bg-green-600 text-white py-4 rounded-xl flex flex-col items-center justify-center transition-all shadow-md active:scale-95 disabled:opacity-50 disabled:active:scale-100 group"
            >
              <span className="font-black text-[11px] uppercase tracking-widest mb-1">{isCheckingOut ? 'Wait...' : 'Cash Pay'}</span>
              <span className="text-[9px] font-bold bg-green-700/40 px-2 py-0.5 rounded shadow-inner tracking-widest group-hover:bg-green-700/60 transition-colors">ALT + 1</span>
            </button>
            <button 
              onClick={() => setShowEmployeeModal(true)} 
              disabled={cart.length === 0 || isCheckingOut || completedOrder}
              className="bg-[#C19A27] hover:bg-[#a38221] text-white py-4 rounded-xl flex flex-col items-center justify-center transition-all shadow-md active:scale-95 disabled:opacity-50 disabled:active:scale-100 group"
            >
              <span className="font-black text-[11px] uppercase tracking-widest mb-1">Staff Account</span>
              <span className="text-[9px] font-bold bg-[#8a6e1c]/40 px-2 py-0.5 rounded shadow-inner tracking-widest group-hover:bg-[#8a6e1c]/60 transition-colors">ALT + 2</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==========================================
          MODAL: Employee Free Meal & Credit Search
      ========================================== */}
      {showEmployeeModal && !completedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="bg-[#0B356F] p-8 text-white">
              <h3 className="text-2xl font-black">Staff Account Checkout</h3>
              <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.2em] mt-1">Select Free Meal or Credit</p>
            </div>

            <div className="p-8 flex-1 overflow-hidden flex flex-col">
              <input 
                type="text" autoFocus placeholder="Scan Barcode or Search Name..."
                value={employeeSearchQuery} onChange={handleEmployeeSearch}
                className="w-full border-2 border-gray-200 py-4 px-6 rounded-xl font-black text-lg focus:border-[#C19A27] outline-none transition-colors mb-4 text-center"
              />

              <div className="flex-1 overflow-y-auto min-h-[250px] border border-gray-100 rounded-xl bg-gray-50/50 p-2 space-y-2 hide-scrollbar">
                {employeeResults.length === 0 && employeeSearchQuery.length >= 2 && (
                   <p className="text-center text-gray-400 font-bold uppercase text-[10px] tracking-widest mt-10">No employee found.</p>
                )}
                {employeeResults.map(emp => {
                  const fullName = emp.first_name ? `${emp.first_name} ${emp.last_name}` : emp.name;
                  const isSelected = selectedEmployee?.id === emp.id;
                  
                  return (
                    <button 
                      key={emp.id}
                      onClick={() => setSelectedEmployee(emp)}
                      className={`w-full text-left p-4 rounded-xl flex justify-between items-center transition-all ${
                        isSelected ? 'bg-blue-50 border-2 border-[#0B356F]' : 'bg-white border border-gray-100 hover:border-[#C19A27]'
                      }`}
                    >
                      <div>
                        <p className="font-black text-gray-900">{fullName}</p>
                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-1">{emp.barcode} • {emp.department}</p>
                      </div>
                      
                      <div className="flex gap-6 text-right">
                        <div>
                          <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Free Meal</p>
                          <p className="font-black text-blue-500">{formatPrice(emp.free_meal_balance)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Credit Used</p>
                          <p className={`font-black ${emp.credit_balance > 0 ? 'text-red-500' : 'text-green-500'}`}>
                            {formatPrice(emp.credit_balance)}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex gap-3 shrink-0">
                <button 
                  onClick={() => handleCheckout('Free Meal')}
                  disabled={!selectedEmployee || isCheckingOut || (selectedEmployee && selectedEmployee.free_meal_balance < cartTotal)} 
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-4 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50"
                  title={selectedEmployee && selectedEmployee.free_meal_balance < cartTotal ? "Insufficient Meal Balance" : ""}
                >
                  {isCheckingOut ? 'Wait...' : 'Use Free Meal'}
                </button>

                <button 
                  onClick={() => handleCheckout('Credit')}
                  disabled={!selectedEmployee || isCheckingOut || (selectedEmployee && selectedEmployee.credit_limit > 0 && (selectedEmployee.credit_balance + cartTotal) > selectedEmployee.credit_limit)} 
                  className="flex-1 bg-[#0B356F] hover:bg-[#082650] text-white py-4 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50"
                >
                  {isCheckingOut ? 'Wait...' : 'Charge Credit'}
                </button>

                <button 
                  onClick={() => {
                    setShowEmployeeModal(false);
                    setSelectedEmployee(null);
                    setEmployeeSearchQuery('');
                    setEmployeeResults([]);
                  }}
                  className="px-6 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-black text-[10px] uppercase tracking-widest transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          🚀 NEW: CHECKOUT SUCCESS / PRINT MODAL
      ========================================== */}
      {completedOrder && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-sm overflow-hidden flex flex-col text-center p-8 transform scale-100 transition-transform">
            
            <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 text-green-500 shadow-inner">
               <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
            </div>

            <h3 className="text-2xl font-black text-gray-900 mb-1">Payment Successful</h3>
            <p className="text-[10px] font-black text-[#C19A27] uppercase tracking-[0.2em] mb-8">
              Order #{completedOrder.orderId} • {completedOrder.paymentMethod}
            </p>

            <div className="bg-gray-50 border border-gray-100 rounded-2xl p-6 mb-8">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Amount</p>
              <p className="text-4xl font-black text-[#0B356F] tracking-tighter">
                {formatPrice(completedOrder.totalAmount)}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <button 
                onClick={handlePrintReceipt}
                className="w-full bg-white hover:bg-gray-50 border-2 border-gray-200 text-gray-700 py-4 rounded-xl font-black text-[11px] uppercase tracking-widest transition-colors shadow-sm flex justify-center items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                Print Receipt
              </button>
              
              <button 
                autoFocus // This makes the button instantly active so hitting Enter clicks it
                onClick={() => setCompletedOrder(null)}
                className="w-full bg-[#0B356F] hover:bg-[#082650] text-white py-4 rounded-xl font-black text-[11px] uppercase tracking-widest transition-colors shadow-lg flex justify-center items-center gap-2"
              >
                Done
                <span className="bg-white/20 px-2 py-0.5 rounded text-[9px] ml-1">ENTER</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default POS;