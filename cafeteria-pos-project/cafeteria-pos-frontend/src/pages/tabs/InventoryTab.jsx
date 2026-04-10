import React, { useState } from 'react';

function InventoryTab({ products, authHeaders, showMessage, loadDashboardData }) {
  const API_URL = `http://${window.location.hostname}:5001/api`;

  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal Form State
  const [movementForm, setMovementForm] = useState({
    type: 'TRANSFER', // 'IN', 'TRANSFER', 'OUT'
    outLocation: 'OUT_POS', // Only used if type === 'OUT'
    quantity: '',
    notes: ''
  });

  const openMovementModal = (product, defaultType = 'TRANSFER') => {
    setSelectedProduct(product);
    setMovementForm({ type: defaultType, outLocation: 'OUT_POS', quantity: '', notes: '' });
    setShowModal(true);
  };

  const handleMovementSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    // If type is OUT, we need to send the specific location (OUT_MAIN or OUT_POS)
    const finalType = movementForm.type === 'OUT' ? movementForm.outLocation : movementForm.type;

    try {
      const res = await fetch(`${API_URL}/inventory/movement`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          productId: selectedProduct.id,
          type: finalType,
          quantity: movementForm.quantity,
          notes: movementForm.notes
        })
      });

      const data = await res.json();

      if (res.ok) {
        showMessage('success', 'Stock movement recorded successfully.');
        setShowModal(false);
        loadDashboardData(); // Refresh the table
      } else {
        showMessage('error', data.error || 'Failed to move stock.');
      }
    } catch (err) {
      showMessage('error', 'Network error during stock movement.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Real-time Search Filtering (UPDATED FOR SKU)
  const filteredProducts = products.filter(p => {
    const searchLower = searchQuery.toLowerCase();
    const nameMatch = p.name.toLowerCase().includes(searchLower);
    const catMatch = p.category_name && p.category_name.toLowerCase().includes(searchLower);
    const skuMatch = p.sku && p.sku.toLowerCase().includes(searchLower); // NEW: Search by Barcode!
    
    return nameMatch || catMatch || skuMatch;
  });

  return (
    <div className="pb-20 relative">
      <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
        
        {/* HEADER & SEARCH */}
        <div className="p-8 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#0B356F]">
          <div>
            <h3 className="text-2xl font-black text-white tracking-tight">Two-Tier Inventory Control</h3>
            <p className="text-[10px] text-[#C19A27] font-bold uppercase tracking-[0.2em] mt-1">
              Main Storage vs POS Display
            </p>
          </div>
          
          <input
            type="text"
            placeholder="Search items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-72 border-none px-6 py-4 rounded-xl text-sm font-bold focus:ring-4 focus:ring-white/20 outline-none transition-all shadow-inner"
          />
        </div>

        {/* MASTER INVENTORY TABLE */}
        <table className="w-full text-left">
          <thead>
            <tr className="bg-gray-50 text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] border-b border-gray-100">
              <th className="p-6">Product Details</th>
              <th className="p-6 text-center border-x border-gray-100 bg-blue-50/30">📦 Main Storage</th>
              <th className="p-6 text-center border-r border-gray-100 bg-amber-50/30">🏪 POS Floor</th>
              <th className="p-6 text-center">Total Assets</th>
              <th className="p-6 text-center">Quick Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filteredProducts.map(prod => {
              const mainStock = prod.main_stock || 0;
              const posStock = prod.stock_quantity || 0;
              const totalStock = mainStock + posStock;
              const isLowPos = posStock <= (prod.low_stock_threshold || 10);

              return (
                <tr key={prod.id} className="hover:bg-blue-50/10 transition-colors group">
                  <td className="p-6">
                    <p className="font-black text-gray-900 leading-tight">{prod.name}</p>
                    <div className="flex gap-2 items-center mt-1">
                      <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest">
                        {prod.category_name || 'Uncategorized'}
                      </span>
                      {/* NEW: DISPLAY SKU IN INVENTORY TABLE */}
                      {prod.sku && (
                        <span className="text-[10px] font-mono font-bold text-[#C19A27] bg-amber-50 px-2 py-0.5 rounded border border-amber-100">
                          🏷️ {prod.sku}
                        </span>
                      )}
                    </div>
                  </td>
                  
                  {/* MAIN STORAGE COLUMN */}
                  <td className="p-6 text-center border-x border-gray-50 bg-blue-50/10">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white border-2 border-blue-100 font-black text-lg text-[#0B356F] shadow-sm">
                      {mainStock}
                    </div>
                  </td>

                  {/* POS FLOOR COLUMN */}
                  <td className="p-6 text-center border-r border-gray-50 bg-amber-50/10">
                    <div className={`inline-flex items-center justify-center w-12 h-12 rounded-xl font-black text-lg shadow-sm border-2 ${
                      isLowPos ? 'bg-red-50 text-red-600 border-red-200 animate-pulse' : 'bg-white text-[#C19A27] border-amber-100'
                    }`}>
                      {posStock}
                    </div>
                    {isLowPos && <p className="text-[9px] font-black text-red-500 uppercase mt-2 tracking-widest">Low Stock</p>}
                  </td>

                  {/* TOTAL COLUMN */}
                  <td className="p-6 text-center">
                    <span className="font-black text-gray-400 text-xl">{totalStock}</span>
                  </td>

                  {/* ACTION BUTTONS */}
                  <td className="p-6">
                    <div className="flex justify-center gap-2">
                      <button onClick={() => openMovementModal(prod, 'IN')} className="p-3 bg-green-50 text-green-600 hover:bg-green-100 rounded-xl transition-colors font-black text-[10px] uppercase tracking-widest" title="Receive Delivery">
                        📥 In
                      </button>
                      <button onClick={() => openMovementModal(prod, 'TRANSFER')} className="p-3 bg-blue-50 text-[#0B356F] hover:bg-blue-100 rounded-xl transition-colors font-black text-[10px] uppercase tracking-widest shadow-sm" title="Transfer to POS">
                        🔄 Transfer
                      </button>
                      <button onClick={() => openMovementModal(prod, 'OUT')} className="p-3 bg-gray-50 text-gray-500 hover:bg-red-50 hover:text-red-500 rounded-xl transition-colors font-black text-[10px] uppercase tracking-widest" title="Adjust / Spoilage">
                        ⚠️ Out
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredProducts.length === 0 && (
              <tr>
                <td colSpan="5" className="p-12 text-center text-gray-400 font-bold uppercase text-xs tracking-widest">
                  No inventory items found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ==========================================
          MOVEMENT MODAL (IN, TRANSFER, OUT)
      ========================================== */}
      {showModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
            
            <div className={`p-8 text-white ${
              movementForm.type === 'IN' ? 'bg-green-600' : 
              movementForm.type === 'TRANSFER' ? 'bg-[#0B356F]' : 'bg-red-500'
            }`}>
              <h3 className="text-2xl font-black">
                {movementForm.type === 'IN' ? '📥 Receive Delivery' : 
                 movementForm.type === 'TRANSFER' ? '🔄 Internal Transfer' : '⚠️ Record Spoilage/Loss'}
              </h3>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] mt-1 text-white/80">
                Item: {selectedProduct.name}
              </p>
            </div>

            {/* MODAL TABS */}
            <div className="flex border-b border-gray-100 bg-gray-50">
              <button onClick={() => setMovementForm({...movementForm, type: 'IN'})} className={`flex-1 py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${movementForm.type === 'IN' ? 'bg-white text-green-600 border-b-2 border-green-600' : 'text-gray-400 hover:bg-gray-100'}`}>Receive (IN)</button>
              <button onClick={() => setMovementForm({...movementForm, type: 'TRANSFER'})} className={`flex-1 py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${movementForm.type === 'TRANSFER' ? 'bg-white text-[#0B356F] border-b-2 border-[#0B356F]' : 'text-gray-400 hover:bg-gray-100'}`}>Transfer</button>
              <button onClick={() => setMovementForm({...movementForm, type: 'OUT'})} className={`flex-1 py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${movementForm.type === 'OUT' ? 'bg-white text-red-500 border-b-2 border-red-500' : 'text-gray-400 hover:bg-gray-100'}`}>Adjust (OUT)</button>
            </div>

            <form onSubmit={handleMovementSubmit} className="p-8 space-y-6">
              
              {/* STATUS BANNER */}
              <div className="bg-gray-50 rounded-2xl p-4 flex justify-around border border-gray-100">
                <div className="text-center">
                  <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Main Storage</p>
                  <p className="text-xl font-black text-[#0B356F]">{selectedProduct.main_stock || 0}</p>
                </div>
                <div className="w-px bg-gray-200"></div>
                <div className="text-center">
                  <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">POS Floor</p>
                  <p className="text-xl font-black text-[#C19A27]">{selectedProduct.stock_quantity || 0}</p>
                </div>
              </div>

              {/* DYNAMIC FIELDS BASED ON TYPE */}
              {movementForm.type === 'TRANSFER' && (
                <p className="text-xs font-bold text-center text-gray-500 bg-blue-50 py-2 rounded-lg border border-blue-100">
                  Moving items from <span className="text-[#0B356F] font-black">Main Storage</span> ➔ <span className="text-[#C19A27] font-black">POS Floor</span>
                </p>
              )}

              {movementForm.type === 'OUT' && (
                <div>
                  <label className="block text-[10px] font-black text-red-400 uppercase tracking-widest mb-2">Source Location</label>
                  <select 
                    value={movementForm.outLocation} onChange={e => setMovementForm({...movementForm, outLocation: e.target.value})}
                    className="w-full border-2 border-red-100 p-4 rounded-xl font-bold focus:border-red-400 outline-none transition-colors appearance-none bg-red-50/30 text-red-700"
                  >
                    <option value="OUT_POS">POS Floor (Front)</option>
                    <option value="OUT_MAIN">Main Storage (Back)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Quantity to Move</label>
                <input 
                  required type="number" min="1" placeholder="0"
                  value={movementForm.quantity} onChange={e => setMovementForm({...movementForm, quantity: e.target.value})}
                  className="w-full border-2 border-gray-200 p-4 rounded-xl font-black text-2xl text-center focus:border-[#0B356F] outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                  Manager Notes {movementForm.type === 'OUT' && <span className="text-red-500">*Required</span>}
                </label>
                <input 
                  type="text" required={movementForm.type === 'OUT'} placeholder={movementForm.type === 'IN' ? "e.g. Invoice #12345" : "Reason for movement..."}
                  value={movementForm.notes} onChange={e => setMovementForm({...movementForm, notes: e.target.value})}
                  className="w-full border-2 border-gray-100 p-4 rounded-xl font-bold focus:border-[#0B356F] outline-none transition-colors"
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  type="submit" disabled={isSubmitting}
                  className={`flex-1 text-white py-5 rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50 ${
                    movementForm.type === 'IN' ? 'bg-green-500 hover:bg-green-600' : 
                    movementForm.type === 'TRANSFER' ? 'bg-[#0B356F] hover:bg-[#082650]' : 'bg-red-500 hover:bg-red-600'
                  }`}
                >
                  {isSubmitting ? 'Processing...' : 'Confirm Action'}
                </button>
                <button 
                  type="button" onClick={() => setShowModal(false)}
                  className="px-8 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-black text-xs uppercase tracking-widest transition-colors"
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

export default InventoryTab;