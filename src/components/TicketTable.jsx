import { Inbox } from 'lucide-react';
import { TicketRow } from './TicketRow.jsx';
import { LoadingSkeleton } from './LoadingSkeleton.jsx';
import { EmptyState } from './EmptyState.jsx';

export function TicketTable({ tickets = [], slaPolicies, loading = false, emptyTitle = 'No tickets found', emptyDescription = 'Create a new IT support ticket to get started.', emptyAction = null }) {
  if (loading) {
    return (
      <div className="p-5">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[#E1E7EF] dark:border-[#293953] text-[12px] font-medium text-[#64748B] dark:text-[#AAB7CE]">
            <th className="px-5 py-3">Ticket / Subject</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Assignee</th>
            <th className="px-5 py-3 text-right">SLA</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E1E7EF] dark:divide-[#293953]">
          {tickets.map((ticket) => (
            <TicketRow key={ticket.ticketId} ticket={ticket} slaPolicies={slaPolicies} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
