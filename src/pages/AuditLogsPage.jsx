import { FileSearch } from 'lucide-react';
import { EmptyState } from '../components/EmptyState.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { formatTimestamp } from '../utils/workflow.js';

export function AuditLogsPage() {
  const { auditLogs } = useAppData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
          Audit logs
        </h1>
        <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
          Immutable history of ticket lifecycle, assignment, and configuration events.
        </p>
      </div>

      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl overflow-hidden">
        {auditLogs.length === 0 ? (
          <EmptyState
            icon={FileSearch}
            title="No audit events yet"
            description="Administrative and ticket changes will appear here chronologically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E1E7EF] dark:border-[#293953] text-xs font-medium text-[#64748B] dark:text-[#AAB7CE]">
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E7EF] dark:divide-[#293953]">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-5 py-3 text-xs text-[#64748B] dark:text-[#AAB7CE] whitespace-nowrap tabular-nums">
                      {formatTimestamp(log.createdAtMs)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-medium text-[#17233D] dark:text-white">{log.actorName || 'User'}</span>
                      <span className="text-xs text-[#64748B] dark:text-[#AAB7CE] ml-1.5">({log.actorRole})</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#4D54D6] dark:text-[#93A3FF] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{log.targetId || '—'}</td>
                    <td className="px-5 py-3 text-xs text-[#64748B] dark:text-[#AAB7CE]">{log.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
