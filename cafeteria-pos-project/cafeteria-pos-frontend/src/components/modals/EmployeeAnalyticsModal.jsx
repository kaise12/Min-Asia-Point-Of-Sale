// src/components/modals/EmployeeAnalyticsModal.jsx

function EmployeeAnalyticsModal({ isOpen, onClose, data, name, formatPrice }) {
  if (!isOpen || !data) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white p-8 rounded-2xl w-full max-w-md shadow-2xl relative">
        <button onClick={onClose} className="absolute top-6 right-6 text-gray-400 hover:text-gray-800 transition-colors">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
        
        <h3 className="text-2xl font-black mb-2">{name}'s Profile</h3>
        
        <div className="bg-blue-50 p-6 rounded-2xl mb-6 text-center border border-blue-100">
          <span className="text-blue-800 font-bold uppercase tracking-wider text-xs">Lifetime Total Spent</span>
          <div className="text-4xl font-black text-blue-600 mt-1">{formatPrice(data.totalSpent)}</div>
        </div>

        <h4 className="font-bold text-gray-800 mb-4">Top Favorite Items</h4>
        {data.favoriteItems.length === 0 ? (
          <p className="text-gray-500 italic text-center p-4 bg-gray-50 rounded-xl">No purchases recorded yet.</p>
        ) : (
          <ul className="space-y-2">
            {data.favoriteItems.map((item, index) => (
              <li key={index} className="flex justify-between items-center bg-gray-50 p-3 rounded-xl border border-gray-100">
                <span className="font-bold text-gray-700">{index + 1}. {item.name}</span>
                <span className="text-sm font-bold text-gray-500 bg-white px-2 py-1 rounded shadow-sm">Bought {item.times_bought}x</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default EmployeeAnalyticsModal;