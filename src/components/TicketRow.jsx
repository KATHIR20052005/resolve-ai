import { useNavigate } from 'react-router-dom';
import { StatusBadge } from './StatusBadge.jsx';
import { PriorityBadge } from './PriorityBadge.jsx';
import { evaluateTicketSla } from '../utils/sla.js';

export function TicketRow({ ticket, slaPolicies }) {
  const navigate = useNavigate();
  const sla = evaluateTicketSla(ticket, Date.now(), slaPolicies);

  const slaClass = sla.breached
    ? 'text-[#B42318] dark:text-[#FCA5A5] font-medium'
    : sla.atRisk
    ? 'text-[#B45309] dark:text-[#FCD34D] font-medium'
    : sla.paused
    ? 'text-[#64748B] dark:text-[#AAB7CE]'
    : 'text-[#087F83] dark:text-[#5EEAD4]';

  return (
    <tr
      tabIndex={0}
      onClick={() => navigate(`/tickets/${ticket.ticketId}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/tickets/${ticket.ticketId}`);
        }
      }}
      className="hover:bg-[#F8FAFC] dark:hover:bg-[#192642] transition-colors cursor-pointer focus-visible:bg-[#EEEDFF]/40"
    >
      <td className="px-5 py-3.5 min-w-[240px]">
        <div className="font-mono text-xs font-medium text-[#4D54D6] dark:text-[#93A3FF] tabular-nums">
          {ticket.ticketId}
        </div>
        <div className="text-sm font-medium text-[#17233D] dark:text-white line-clamp-1 mt-0.5">
          {ticket.subject}
        </div>
      </td>
      <td className="px-4 py-3.5 text-sm text-[#64748B] dark:text-[#AAB7CE] whitespace-nowrap">
        {ticket.category}
      </td>
      <td className="px-4 py-3.5 whitespace-nowrap">
        <PriorityBadge priority={ticket.priority} />
      </td>
      <td className="px-4 py-3.5 whitespace-nowrap">
        <StatusBadge status={ticket.status} />
      </td>
      <td className="px-4 py-3.5 text-sm text-[#17233D] dark:text-[#E2E8F0] whitespace-nowrap">
        {ticket.assignedEngineerName || <span className="text-[#64748B] dark:text-[#AAB7CE]">Unassigned</span>}
      </td>
      <td className={`px-5 py-3.5 text-xs whitespace-nowrap tabular-nums text-right ${slaClass}`}>
        {sla.label}
      </td>
    </tr>
  );
}
