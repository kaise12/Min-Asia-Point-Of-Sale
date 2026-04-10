import React, { useState } from 'react';

function MenuTab({ 
  categories, 
  products, 
  productForm, 
  setProductForm, 
  editingId, 
  setEditingId, 
  isSubmitting, 
  setIsSubmitting, 
  authHeaders, 
  showMessage, 
  loadDashboardData, 
  handleArchive, 
  formatPrice 
}) {

  const API_URL = `http://${window.location.hostname}:5001/api`;

  // SEARCH & PAGINATION STATES
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 8;

  // ==========================================
  // NEW: CATEGORY MODAL STATES
  // ==========================================
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isSubmittingCategory, setIsSubmittingCategory] = useState(false);

  const resetForm = () => {
    setProductForm({ 
      name: '', 
      sku: '', 
      category_id: categories.length > 0 ? categories[0].id : '', 
      cost_price: '', 
      price: '', 
      stock_quantity: '', 
      low_stock_threshold: '10' 
    });
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const url = editingId ? `${API_URL}/products/${editingId}` : `${API_URL}/products`;
    const method = editingId ? 'PUT' : 'POST';

    const payload = {
      ...productForm,
      price: Math.round(parseFloat(productForm.price || 0) * 100),
      cost_price: Math.round(parseFloat(productForm.cost_price || 0) * 100),
      stock_quantity: parseInt(productForm.stock_quantity || 0, 10),
      low_stock_threshold: parseInt(productForm.low_stock_threshold || 10, 10)
    };

    try {
      const res = await fetch(url, { method, headers: authHeaders, body: JSON.stringify(payload) });
      const data = await res.json();
      
      if (res.ok) {
        showMessage('success', `Menu item ${editingId ? 'updated' : 'added'} successfully.`);
        resetForm();
        loadDashboardData();
      } else {
        showMessage('error', data.error || 'Failed to save menu item.');
      }
    } catch (err) {
      showMessage('error', 'Network error while saving item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (prod) => {
    setEditingId(prod.id);
    setProductForm({
      name: prod.name,
      sku: prod.sku || '', 
      category_id: prod.category_id,
      price: (prod.price / 100).toFixed(2),
      cost_price: (prod.cost_price / 100).toFixed(2),
      stock_quantity: prod.stock_quantity,
      low_stock_threshold: prod.low_stock_threshold
    });
  };

  // ==========================================
  // NEW: SUBMIT NEW CATEGORY LOGIC
  // ==========================================
  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    
    setIsSubmittingCategory(true);
    try {
      const res = await fetch(`${API_URL}/categories`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: newCategoryName })
      });
      const data = await res.json();
      
      if (res.ok) {
        showMessage('success', `Category "${data.name}" created!`);
        setShowCategoryModal(false);
        setNewCategoryName('');
        await loadDashboardData(); // Refresh global categories
        // Auto-select the newly created category in the form!
        setProductForm(prev => ({ ...prev, category_id: data.id }));
      } else {
        showMessage('error', data.error || 'Failed to create category.');
      }
    } catch (err) {
      showMessage('error', 'Network error while saving category.');
    } finally {
      setIsSubmittingCategory(false);
    }
  };

  // SEARCH & PAGINATION LOGIC
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1); 
  };

  const filteredProducts = products.filter(p => {
    const searchLower = searchQuery.toLowerCase();
    const nameMatch = p.name.toLowerCase().includes(searchLower);
    const catMatch = p.category_name && p.category_name.toLowerCase().includes(searchLower);
    const skuMatch = p.sku && p.sku.toLowerCase().includes(searchLower);
    
    return nameMatch || catMatch || skuMatch;
  });

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE) || 1;
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE, 
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="flex flex-col xl:flex-row gap-8 pb-20 relative">
      
      {/* LEFT COLUMN: Menu Editor Form */}
      <div className="xl:w-1/3">
        <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden sticky top-0">
          <div className="bg-[#0B356F] p-8 text-white">
            <h3 className="text-xl font-black">{editingId ? 'Edit Menu Item' : 'Add Menu Item'}</h3>
            <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.2em] mt-1">
              Pricing & Barcode Setup
            </p>
          </div>
          
          <form onSubmit={handleSubmit} className="p-8 space-y-5">
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Item Name</label>
              <input 
                required type="text" placeholder="e.g. Chicken Adobo"
                value={productForm.name} onChange={e => setProductForm({...productForm, name: e.target.value})}
                className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-[10px] font-black text-[#C19A27] uppercase tracking-widest">SKU / Barcode</label>
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Optional</span>
              </div>
              <input 
                type="text" placeholder="Scan or type barcode..."
                value={productForm.sku || ''} onChange={e => setProductForm({...productForm, sku: e.target.value})}
                className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold font-mono focus:border-[#C19A27] outline-none transition-colors"
              />
            </div>

            {/* UPDATED: CATEGORY FIELD WITH "+ ADD NEW" BUTTON */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest">Category</label>
                <button 
                  type="button" 
                  onClick={() => setShowCategoryModal(true)}
                  className="text-[9px] font-black text-[#0B356F] bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded uppercase tracking-widest transition-colors flex items-center gap-1"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4" /></svg>
                  New Type
                </button>
              </div>
              <select 
                required
                value={productForm.category_id} onChange={e => setProductForm({...productForm, category_id: e.target.value})}
                className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors appearance-none bg-white"
              >
                {categories.length === 0 && <option value="">No Categories Found</option>}
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-dashed border-gray-200">
              <div>
                <label className="block text-[10px] font-black text-red-400 uppercase tracking-widest mb-2">Cost (₱)</label>
                <input 
                  required type="number" min="0" step="0.01" placeholder="0.00"
                  value={productForm.cost_price} onChange={e => setProductForm({...productForm, cost_price: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-red-400 outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-green-500 uppercase tracking-widest mb-2">Sell (₱)</label>
                <input 
                  required type="number" min="0" step="0.01" placeholder="0.00"
                  value={productForm.price} onChange={e => setProductForm({...productForm, price: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-green-400 outline-none transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Init Stock</label>
                <input 
                  required type="number" min="0"
                  value={productForm.stock_quantity} onChange={e => setProductForm({...productForm, stock_quantity: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-amber-500 uppercase tracking-widest mb-2">Low Warn</label>
                <input 
                  required type="number" min="0"
                  value={productForm.low_stock_threshold} onChange={e => setProductForm({...productForm, low_stock_threshold: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-amber-400 outline-none transition-colors"
                />
              </div>
            </div>

            <div className="pt-6 flex gap-3">
              <button 
                type="submit" disabled={isSubmitting}
                className="flex-1 bg-[#0B356F] hover:bg-[#082650] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest transition-colors shadow-lg active:scale-95 disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : (editingId ? 'Update Item' : 'Add to Menu')}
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

      {/* RIGHT COLUMN: Menu Master List (Unchanged) */}
      <div className="xl:w-2/3">
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden flex flex-col h-full">
          
          <div className="p-8 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
            <div>
              <h3 className="text-xl font-black text-[#0B356F]">Master Menu List</h3>
              <p className="text-xs font-bold text-gray-400 mt-1">{filteredProducts.length} Items Found</p>
            </div>

            <div className="w-full sm:w-auto">
              <input
                type="text"
                placeholder="Search Item, Category, or SKU..."
                value={searchQuery}
                onChange={handleSearchChange}
                className="w-full sm:w-72 border-2 border-gray-200 px-5 py-3 rounded-xl text-xs font-bold focus:border-[#0B356F] outline-none transition-colors"
              />
            </div>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-white text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] border-b-2 border-gray-100">
                  <th className="p-6">Product Details</th>
                  <th className="p-6">Pricing Margin</th>
                  <th className="p-6 text-center">Stock Level</th>
                  <th className="p-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {paginatedProducts.map(prod => {
                  const isLowStock = prod.stock_quantity <= prod.low_stock_threshold;
                  const profit = prod.price - prod.cost_price;
                  const marginPercent = prod.price > 0 ? ((profit / prod.price) * 100).toFixed(0) : 0;

                  return (
                    <tr key={prod.id} className="hover:bg-blue-50/30 transition-colors group">
                      <td className="p-6">
                        <p className="font-black text-gray-900 leading-tight text-sm">{prod.name}</p>
                        <div className="flex gap-2 items-center mt-2">
                          <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest">
                            {prod.category_name || 'Uncategorized'}
                          </span>
                          {prod.sku && (
                            <span className="text-[10px] font-mono font-bold text-[#C19A27] bg-amber-50 px-2 py-0.5 rounded border border-amber-100">
                              🏷️ {prod.sku}
                            </span>
                          )}
                        </div>
                      </td>
                      
                      <td className="p-6">
                        <div className="flex flex-col gap-1">
                          <div className="flex justify-between w-28 text-xs font-black">
                            <span className="text-gray-400">Sell:</span> 
                            <span className="text-green-600">{formatPrice(prod.price)}</span>
                          </div>
                          <div className="flex justify-between w-28 text-[10px] font-bold">
                            <span className="text-gray-400">Cost:</span> 
                            <span className="text-red-400">{formatPrice(prod.cost_price)}</span>
                          </div>
                          <div className="text-[9px] font-black text-blue-500 uppercase mt-1">
                            Margin: {marginPercent}%
                          </div>
                        </div>
                      </td>

                      <td className="p-6 text-center">
                        <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl font-black text-sm ${
                          isLowStock ? 'bg-red-50 text-red-500 ring-2 ring-red-100' : 'bg-gray-50 text-gray-700'
                        }`}>
                          {prod.stock_quantity}
                        </div>
                        {isLowStock && <p className="text-[9px] font-black text-red-400 uppercase mt-2 tracking-widest animate-pulse">Low Stock</p>}
                      </td>

                      <td className="p-6">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => handleEdit(prod)} className="p-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors" title="Edit Item">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                          </button>
                          <button onClick={() => handleArchive('product', prod.id)} className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors" title="Archive Item">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paginatedProducts.length === 0 && (
                  <tr>
                    <td colSpan="4" className="p-12 text-center text-gray-400 font-bold uppercase text-xs tracking-widest">
                      {searchQuery ? 'No items match your search.' : 'No items in the menu.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {filteredProducts.length > ITEMS_PER_PAGE && (
            <div className="p-6 border-t border-gray-100 bg-white flex items-center justify-between shrink-0">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest hidden sm:block">
                Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredProducts.length)} of {filteredProducts.length}
              </p>
              
              <div className="flex items-center gap-4 w-full sm:w-auto justify-center">
                <button 
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-4 py-2 bg-gray-50 text-gray-600 rounded-lg font-black text-[10px] uppercase tracking-widest hover:bg-[#0B356F] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-gray-50 disabled:hover:text-gray-600"
                >
                  Previous
                </button>
                
                <span className="text-xs font-black text-[#0B356F]">
                  Page {currentPage} of {totalPages}
                </span>

                <button 
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 bg-gray-50 text-gray-600 rounded-lg font-black text-[10px] uppercase tracking-widest hover:bg-[#0B356F] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-gray-50 disabled:hover:text-gray-600"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==========================================
          NEW: ADD CATEGORY MODAL UI
      ========================================== */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm overflow-hidden flex flex-col transform transition-all">
            
            <div className="bg-[#0B356F] p-6 text-white flex justify-between items-center">
              <div>
                <h3 className="text-xl font-black">New Category</h3>
                <p className="text-[9px] text-[#C19A27] font-bold uppercase tracking-[0.2em] mt-1">Menu Organization</p>
              </div>
              <button 
                onClick={() => setShowCategoryModal(false)} 
                className="text-white/60 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-xl"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <form onSubmit={handleCategorySubmit} className="p-8 space-y-6 bg-gray-50/30">
              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Category Name</label>
                <input 
                  required autoFocus type="text" placeholder="e.g. Beverages, Hot Meals..."
                  value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)}
                  className="w-full border-2 border-gray-200 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors bg-white shadow-sm"
                />
              </div>

              <div className="flex gap-3">
                <button 
                  type="submit" disabled={isSubmittingCategory} 
                  className="flex-1 bg-[#0B356F] hover:bg-[#082650] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest transition-colors shadow-lg active:scale-95 disabled:opacity-50"
                >
                  {isSubmittingCategory ? 'Saving...' : 'Save Category'}
                </button>
                <button 
                  type="button" onClick={() => setShowCategoryModal(false)} 
                  className="px-6 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-black text-xs uppercase tracking-widest transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
            
          </div>
        </div>
      )}

    </div>
  );
}

export default MenuTab;