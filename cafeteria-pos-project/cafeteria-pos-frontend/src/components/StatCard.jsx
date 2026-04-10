// src/components/StatCard.jsx

function StatCard({ title, value, colorClass, subtitle, isHighlight }) {
  return (
    <div className={`bg-white p-6 rounded-2xl shadow-sm border-l-4 ${colorClass}`}>
      <p className="text-sm font-bold text-gray-400 uppercase">{title}</p>
      <h3 className={`text-3xl font-black mt-1 ${isHighlight ? 'text-green-600' : 'text-gray-800'}`}>
        {value}
      </h3>
      {subtitle && (
        <p className="text-xs font-bold text-gray-400 mt-2">{subtitle}</p>
      )}
    </div>
  );
}

export default StatCard;