// src/pages/tabs/SettingsTab.jsx

function SettingsTab({ canAccessSettings, isSuperAdmin, handleGlobalReset, handleFactoryReset }) {
  if (!canAccessSettings) return null;

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <h4 className="font-bold text-gray-800 text-lg">Force Daily Reset</h4>
        <p className="text-gray-500 text-sm mt-1 mb-4">
          Manually force all employees to reset to their maximum daily free meal allowance right now.
        </p>
        <button 
          onClick={handleGlobalReset} 
          className="bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 px-6 rounded-xl transition-all shadow-md active:scale-95"
        >
          Reset All Free Meals
        </button>
      </div>

      {isSuperAdmin && (
        <div className="bg-red-50 rounded-2xl shadow-sm border border-red-200 p-8">
          <h4 className="font-black text-red-700 text-lg">DANGER ZONE: Factory Reset</h4>
          <p className="text-red-900 text-sm mt-1 mb-4 font-medium">
            This permanently deletes ALL operational data (Menu, Employees, Orders, Settings). This cannot be undone.
          </p>
          <button 
            onClick={handleFactoryReset} 
            className="bg-red-600 hover:bg-red-700 text-white font-black py-3 px-6 rounded-xl transition-all shadow-md active:scale-95"
          >
            WIPE ALL DATA
          </button>
        </div>
      )}
    </div>
  );
}

export default SettingsTab;