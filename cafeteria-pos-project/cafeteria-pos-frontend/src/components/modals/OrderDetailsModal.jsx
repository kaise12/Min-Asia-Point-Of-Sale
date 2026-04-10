// src/components/modals/OrderDetailsModal.jsx
import { useState, useEffect } from 'react';

function OrderDetailsModal({ isOpen, onClose, orderId, authHeaders, formatPrice, formatDate }) {
  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && orderId) {
      setLoading(true);
      fetch(`http://192.168.1.52:5001/api/orders/${orderId}`, { headers: authHeaders })
        .then(res => res.json())
        .then(data => {
          setOrderData(data);
          setLoading(false);
        })
        .catch(err => {
          console.error(err);
          setLoading(false);
        });
    } else {
      setOrderData(null);
    }
  }, [isOpen, orderId, authHeaders]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-gray-900 text-white p-6 relative shrink-0">
          <button onClick={onClose} className="absolute top-6 right-6 text-gray-400 hover:text-white transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
          <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-1">Digital Receipt</h3>
          <h2 className="text-3xl font-black">Order #{orderId}</h2>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 bg-gray-50">
          {loading ? (
             <div className="text-center text-gray-500 font-bold py-10">Fetching receipt data...</div>
          ) : !orderData || orderData.error ? (
             <div className="text-center text-red-500 font-bold py-10">Failed to load order.</div>
          ) : (
            <div className="space-y-6">
              
              {/* Meta Info */}
              <div className="grid grid-cols-2 gap-4 bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase">Date</p>
                  <p className="font-bold text-gray-800 text-sm">{formatDate(orderData.created_at)}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase">Cashier</p>
                  <p className="font-bold text-blue-600 text-sm">@{orderData.cashier_name}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs font-bold text-gray-400 uppercase">Customer</p>
                  <p className="font-bold text-gray-800">{orderData.employee_name || 'Walk-In Guest'}</p>
                </div>
              </div>

              {/* Status Banner */}
              {orderData.status !== 'Completed' && (
                <div className="bg-red-100 border border-red-200 text-red-800 p-3 rounded-xl text-center font-black uppercase tracking-wider text-sm">
                  This order was VOIDED
                </div>
              )}

              {/* Items List */}
              <div>
                <h4 className="font-bold text-gray-800 mb-3 border-b border-gray-200 pb-2">Purchased Items</h4>
                <ul className="space-y-3">
                  {orderData.items.map(item => (
                    <li key={item.id} className="flex justify-between items-center bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <div className="flex items-center gap-3">
                        <span className="bg-gray-100 text-gray-600 font-bold px-2 py-1 rounded text-sm">{item.quantity}x</span>
                        <span className="font-bold text-gray-800">{item.name}</span>
                      </div>
                      <span className="font-black text-gray-900">{formatPrice(item.price_at_time * item.quantity)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Total Summary */}
              <div className="border-t-2 border-dashed border-gray-300 pt-4 mt-6">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-gray-500">Payment Method</span>
                  <span className="font-bold text-gray-800">{orderData.payment_method}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-black text-xl text-gray-800">Total</span>
                  <span className="font-black text-3xl text-blue-600">{formatPrice(orderData.total_amount)}</span>
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default OrderDetailsModal;