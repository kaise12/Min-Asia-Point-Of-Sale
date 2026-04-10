// src/pages/tabs/AuditTab.jsx

function AuditTab({ auditLogs, formatDate }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-auto h-[700px]">
      <table className="w-full text-left font-mono text-sm">
        <thead className="bg-gray-900 text-gray-300 sticky top-0">
          <tr className="uppercase">
            <th className="p-4">Timestamp</th>
            <th className="p-4">User</th>
            <th className="p-4">Action</th>
            <th className="p-4">Details</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {auditLogs.map(log => (
            <tr key={log.id} className="hover:bg-gray-50">
              <td className="p-4 text-gray-500">{formatDate(log.created_at)}</td>
              <td className="p-4 font-bold text-blue-600">@{log.username}</td>
              <td className="p-4">
                <span className="bg-gray-200 text-gray-800 px-2 py-1 rounded font-bold text-xs">
                  {log.action}
                </span>
              </td>
              <td className="p-4 text-gray-700">{log.details}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default AuditTab;