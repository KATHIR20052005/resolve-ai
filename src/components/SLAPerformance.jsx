import { CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { computeSlaCompliance } from '../utils/sla.js';

export function SLAPerformance({ tickets = [], slaPolicies }) {
  const stats = computeSlaCompliance(tickets, Date.now(), slaPolicies);

  const barColor =
    stats.compliancePct >= 90
      ? 'bg-[#087F83]'
      : stats.compliancePct >= 75
      ? 'bg-[#D97706]'
      : 'bg-[#B42318]';

  return (
    <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5 flex flex-col justify-between h-full">
      <div>
        <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white">
          SLA performance
        </h2>
        <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mt-0.5">
          Calculated live against configured organization policies
        </p>

        <div className="mt-6 flex items-baseline justify-between gap-2">
          <div className="text-[36px] leading-none font-bold text-[#17233D] dark:text-white tabular-nums">
            {stats.compliancePct}%
          </div>
          <span className="text-xs font-medium text-[#64748B] dark:text-[#AAB7CE] tabular-nums">
            {stats.withinSla} of {stats.total} within SLA
          </span>
        </div>

        <div
          className="mt-3 w-full h-3 rounded-full bg-[#EEF2F6] dark:bg-[#1F2C45] overflow-hidden"
          role="progressbar"
          aria-valuenow={stats.compliancePct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="SLA compliance percentage"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${stats.compliancePct}%` }}
          />
        </div>
      </div>

      <div className="mt-6 divide-y divide-[#E1E7EF] dark:divide-[#293953] border-t border-[#E1E7EF] dark:border-[#293953]">
        <div className="py-3 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-[#17233D] dark:text-[#E2E8F0]">
            <CheckCircle2 className="w-4 h-4 text-[#087F83]" />
            Tickets within SLA
          </span>
          <span className="font-semibold text-[#17233D] dark:text-white tabular-nums">
            {stats.withinSla}
          </span>
        </div>
        <div className="py-3 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-[#17233D] dark:text-[#E2E8F0]">
            <AlertTriangle className="w-4 h-4 text-[#B42318]" />
            Breached tickets
          </span>
          <span className="font-semibold text-[#B42318] dark:text-[#FCA5A5] tabular-nums">
            {stats.breached}
          </span>
        </div>
        <div className="py-3 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-[#17233D] dark:text-[#E2E8F0]">
            <Clock className="w-4 h-4 text-[#B45309]" />
            Requiring attention
          </span>
          <span className="font-semibold text-[#B45309] dark:text-[#FCD34D] tabular-nums">
            {stats.attention}
          </span>
        </div>
      </div>
    </div>
  );
}
