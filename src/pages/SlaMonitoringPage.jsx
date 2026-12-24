import { useEffect, useRef, useState } from 'react';
import { Clock, AlertTriangle, CheckCircle2, Save } from 'lucide-react';
import { DashboardCard } from '../components/DashboardCard.jsx';
import { TicketTable } from '../components/TicketTable.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { computeSlaCompliance, evaluateTicketSla } from '../utils/sla.js';

export function SlaMonitoringPage() {
  const { tickets, slaPolicies, upsertSlaPolicy, notifySlaBreach } = useAppData();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'admin' || user?.role === 'engineer';
  const notifiedRef = useRef(new Set());

  const [draftPolicies, setDraftPolicies] = useState(slaPolicies);

  useEffect(() => {
    setDraftPolicies(slaPolicies);
  }, [slaPolicies]);

  const nowMs = Date.now();
  const summary = computeSlaCompliance(tickets, nowMs, slaPolicies);
  const flaggedTickets = tickets.filter((t) => {
    const sla = evaluateTicketSla(t, nowMs, slaPolicies);
    return (sla.breached || sla.atRisk) && !['Resolved', 'Closed'].includes(t.status);
  });

  useEffect(() => {
    if (!isStaff || !notifySlaBreach) return;
    const breachedTickets = tickets.filter((t) => {
      if (['Resolved', 'Closed'].includes(t.status)) return false;
      return evaluateTicketSla(t, Date.now(), slaPolicies).breached;
    });
    for (const t of breachedTickets) {
      if (notifiedRef.current.has(t.ticketId)) continue;
      notifiedRef.current.add(t.ticketId);
      notifySlaBreach(t).catch(() => {});
    }
  }, [isStaff, tickets, slaPolicies, notifySlaBreach]);

  const handleSave = async (priority) => {
    const policy = draftPolicies.find((p) => p.priority === priority);
    if (!policy) return;
    const normalized = {
      ...policy,
      targetHours: Math.max(1, Math.min(720, Math.round(Number(policy.targetHours) || 24))),
      warningThresholdPct: Math.max(10, Math.min(99, Math.round(Number(policy.warningThresholdPct) || 75))),
    };
    try {
      await upsertSlaPolicy(normalized);
      showToast(`${priority} SLA target updated to ${normalized.targetHours}h.`);
    } catch (err) {
      showToast(err, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
          SLA monitoring
        </h1>
        <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
          Live calculation of overdue and at-risk tickets against configured organization targets.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <DashboardCard label="SLA compliance" value={`${summary.compliancePct}%`} supporting={`${summary.total} tickets evaluated`} icon={CheckCircle2} accent="teal" />
        <DashboardCard label="Within SLA" value={summary.withinSla} supporting="Meeting target deadlines" icon={Clock} accent="green" />
        <DashboardCard label="At risk" value={summary.attention} supporting="Approaching breach threshold" icon={Clock} accent="amber" />
        <DashboardCard label="Breached" value={summary.breached} supporting="Past configured SLA deadline" icon={AlertTriangle} accent="red" />
      </div>

      {/* Policy Config */}
      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
        <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white mb-1">
          SLA policy targets
        </h2>
        <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mb-4">
          Example organization defaults: Critical 4h · High 8h · Medium 24h · Low 72h.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E1E7EF] dark:border-[#293953] text-xs text-[#64748B] dark:text-[#AAB7CE]">
                <th className="py-2.5 pr-4">Priority</th>
                <th className="py-2.5 px-4">Target (hours)</th>
                <th className="py-2.5 px-4">Warning (%)</th>
                <th className="py-2.5 px-4">Pause when Waiting</th>
                {isAdmin && <th className="py-2.5 pl-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E7EF] dark:divide-[#293953]">
              {draftPolicies.map((policy) => (
                <tr key={policy.priority}>
                  <td className="py-3 pr-4 font-semibold text-[#17233D] dark:text-white">{policy.priority}</td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min={1}
                      max={720}
                      disabled={!isAdmin}
                      aria-label={`${policy.priority} target hours`}
                      value={policy.targetHours}
                      onChange={(e) =>
                        setDraftPolicies((prev) =>
                          prev.map((p) => (p.priority === policy.priority ? { ...p, targetHours: Number(e.target.value) } : p))
                        )
                      }
                      className="w-24 h-9 px-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] tabular-nums disabled:opacity-60"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min={10}
                      max={99}
                      disabled={!isAdmin}
                      aria-label={`${policy.priority} warning percent`}
                      value={policy.warningThresholdPct}
                      onChange={(e) =>
                        setDraftPolicies((prev) =>
                          prev.map((p) => (p.priority === policy.priority ? { ...p, warningThresholdPct: Number(e.target.value) } : p))
                        )
                      }
                      className="w-24 h-9 px-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] tabular-nums disabled:opacity-60"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      aria-label={`Pause ${policy.priority} SLA when waiting`}
                      checked={Boolean(policy.pauseOnWaiting)}
                      onChange={(e) =>
                        setDraftPolicies((prev) =>
                          prev.map((p) => (p.priority === policy.priority ? { ...p, pauseOnWaiting: e.target.checked } : p))
                        )
                      }
                    />
                  </td>
                  {isAdmin && (
                    <td className="py-3 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleSave(policy.priority)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-xs font-medium"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Save
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Breached & At-Risk Queue */}
      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E1E7EF] dark:border-[#293953]">
          <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white">
            Breached & at-risk queue
          </h2>
        </div>
        <TicketTable
          tickets={flaggedTickets}
          slaPolicies={slaPolicies}
          emptyTitle="All active tickets are within SLA"
          emptyDescription="No open tickets are currently breached or approaching their warning threshold."
        />
      </div>
    </div>
  );
}
