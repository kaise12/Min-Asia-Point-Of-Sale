// src/components/modals/StockCountModal.jsx
import { useState, useEffect } from 'react';

function StockCountModal({ isOpen, onClose, product, onSubmit }) {
  // We move the local form state INSIDE the modal!
  const [actual, setActual] = useState('');
  const [notes, setNotes] = useState('');

  // Reset the form whenever a new product is selected
  useEffect(() => {
    if (isOpen) {
      setActual('');
      setNotes('');
    }
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(product.id, actual, notes);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white p-8 rounded-2xl w-full max-w-sm shadow-2xl">
        <h3 className="text-xl font-bold mb-2">Physical Stock Count</h3>
        <p className="text-gray-500 text-sm mb-6">
          Log the actual shelf count for <strong className="text-gray-800">{product.name}</strong> to calculate variance.
        </p>
        
        <div className="bg-gray-100 p-4 rounded-xl mb-4 flex justify-between">
          <span className="font-bold text-gray-600">System Expected:</span>
          <span className="font-black text-gray-800">{product.stock_quantity}</span>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-bold text-gray-700 mb-1">Actual Shelf Count</label>
            <input type="number" min="0" required autoFocus value={actual} onChange={(e) => setActual(e.target.value)} className="w-full border-2 p-3 rounded-xl focus:border-purple-500 outline-none font-bold text-lg" />
          </div>
          <div className="mb-6">
            <label className="block text-sm font-bold text-gray-700 mb-1">Notes / Reason (Optional)</label>
            <input type="text" placeholder="e.g. Found expired items" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full border-2 p-3 rounded-xl focus:border-purple-500 outline-none" />
          </div>
          <div className="flex gap-4">
            <button type="button" onClick={onClose} className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-3 rounded-xl transition-colors">Cancel</button>
            <button type="submit" className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl transition-colors">Log Count</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default StockCountModal;