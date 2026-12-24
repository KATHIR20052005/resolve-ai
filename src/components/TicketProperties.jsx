import { PRIORITIES, TICKET_CATEGORIES } from '../constants/helpdesk.js';
import { evaluateTicketSla } from '../utils/sla.js';

export function TicketProperties({
  ticket,
  members = [],
  teams = [],
  tickets = [],
  slaPolicies,
  canEdit = false,
  onUpdate,
}) {
  const sla = evaluateTicketSla(ticket, Date.now(), slaPolicies);
  const engineers = members.filter((m) => (m.role === 'engineer' || m.role === 'admin') && m.active !== false);
  const openWorkload = new Map();
  for (const t of tickets) {
    if (t.assignedEngineerId && !['Resolved', 'Closed'].includes(t.status)) {
      openWorkload.set(t.assignedEngineerId, (openWorkload.get(t.assignedEngineerId) || 0) + 1);
    }
  }

  const slaColor = sla.breached
    ? 'text-[#B42318] dark:text-[#FCA5A5]'
    : sla.atRisk
    ? 'text-[#B45309] dark:text-[#FCD34D]'
    : 'text-[#087F83] dark:text-[#5EEAD4]';

  return (
    <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
      <h2 className="text-[16px] font-semibold text-[#17233D] dark:text-white mb-4">
        Ticket properties
      </h2>

      <div className="space-y-3.5 text-sm">
        <div>
          <label htmlFor="prop-engineer" className="block text-xs text-[#64748B] dark:text-[#AAB7CE] mb-1">
            Assigned engineer
          </label>
          {canEdit ? (
            <select
              id="prop-engineer"
              value={ticket.assignedEngineerId || ''}
              onChange={(e) => {
                const eng = engineers.find((m) => m.uid === e.target.value);
                onUpdate(
                  {
                    assignedEngineerId: eng ? eng.uid : '',
                    assignedEngineerName: eng ? eng.displayName : '',
                    status: eng && ticket.status === 'Open' ? 'Assigned' : ticket.status,
                  },
                  'Assignment updated',
                  eng ? `Assigned to ${eng.displayName}` : 'Moved to unassigned queue'
                );
              }}
              className="w-full h-9 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] px-2.5 text-sm text-[#17233D] dark:text-white"
            >
              <option value="">Unassigned</option>
              {engineers.map((eng) => (
                <option key={eng.uid} value={eng.uid}>
                  {eng.displayName} ({eng.availability || 'Available'} · {openWorkload.get(eng.uid) || 0} open)
                </option>
              ))}
            </select>
          ) : (
            <div className="font-medium text-[#17233D] dark:text-white">
              {ticket.assignedEngineerName || 'Unassigned'}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="prop-team" className="block text-xs text-[#64748B] dark:text-[#AAB7CE] mb-1">
            Support team
          </label>
          {canEdit ? (
            <select
              id="prop-team"
              value={ticket.assignedTeamId || ''}
              onChange={(e) => {
                const team = teams.find((t) => t.teamId === e.target.value);
                onUpdate(
                  {
                    assignedTeamId: team ? team.teamId : '',
                    assignedTeamName: team ? team.name : '',
                  },
                  'Team updated',
                  team ? `Routed to ${team.name}` : 'Team cleared'
                );
              }}
              className="w-full h-9 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] px-2.5 text-sm text-[#17233D] dark:text-white"
            >
              <option value="">Unassigned team</option>
              {teams.map((t) => (
                <option key={t.teamId} value={t.teamId}>
                  {t.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="font-medium text-[#17233D] dark:text-white">
              {ticket.assignedTeamName || 'General IT Support'}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="prop-priority" className="block text-xs text-[#64748B] dark:text-[#AAB7CE] mb-1">
              Priority
            </label>
            {canEdit ? (
              <select
                id="prop-priority"
                value={ticket.priority}
                onChange={(e) =>
                  onUpdate({ priority: e.target.value }, 'Priority changed', `Changed to ${e.target.value}`)
                }
                className="w-full h-9 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] px-2.5 text-sm text-[#17233D] dark:text-white"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            ) : (
              <div className="font-medium text-[#17233D] dark:text-white">{ticket.priority}</div>
            )}
          </div>

          <div>
            <span className="block text-xs text-[#64748B] dark:text-[#AAB7CE] mb-1">SLA remaining</span>
            <div className={`text-sm font-semibold tabular-nums pt-1.5 ${slaColor}`}>
              {sla.label}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="prop-category" className="block text-xs text-[#64748B] dark:text-[#AAB7CE] mb-1">
            Category
          </label>
          {canEdit ? (
            <select
              id="prop-category"
              value={ticket.category}
              onChange={(e) =>
                onUpdate({ category: e.target.value }, 'Category updated', `Changed to ${e.target.value}`)
              }
              className="w-full h-9 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] px-2.5 text-sm text-[#17233D] dark:text-white"
            >
              {TICKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          ) : (
            <div className="font-medium text-[#17233D] dark:text-white">{ticket.category}</div>
          )}
        </div>

        <div className="pt-3 border-t border-[#E1E7EF] dark:border-[#293953] grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-[#64748B] dark:text-[#AAB7CE] block">Device type</span>
            <span className="font-medium text-[#17233D] dark:text-white mt-0.5 block">
              {ticket.deviceType || 'Not specified'}
            </span>
          </div>
          <div>
            <span className="text-[#64748B] dark:text-[#AAB7CE] block">Operating system</span>
            <span className="font-medium text-[#17233D] dark:text-white mt-0.5 block">
              {ticket.operatingSystem || 'Not specified'}
            </span>
          </div>
          <div>
            <span className="text-[#64748B] dark:text-[#AAB7CE] block">Impact</span>
            <span className="font-medium text-[#17233D] dark:text-white mt-0.5 block">
              {ticket.impact || 'Medium'}
            </span>
          </div>
          <div>
            <span className="text-[#64748B] dark:text-[#AAB7CE] block">Urgency</span>
            <span className="font-medium text-[#17233D] dark:text-white mt-0.5 block">
              {ticket.urgency || 'Medium'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
