import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { TicketTable } from '../components/TicketTable.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { PRIORITIES, TICKET_CATEGORIES, TICKET_STATUSES } from '../constants/helpdesk.js';

export function TicketsPage({ mode = 'all' }) {
  const { tickets, slaPolicies, loading } = useAppData();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const baseTickets = useMemo(() => {
    if (mode === 'assignments') {
      return tickets.filter((t) => t.assignedEngineerId === user?.uid);
    }
    return tickets;
  }, [tickets, mode, user?.uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = baseTickets.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (q) {
        const hay = `${t.ticketId} ${t.subject} ${t.category} ${t.employeeName} ${t.assignedEngineerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const priorityRank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    return [...list].sort((a, b) => {
      if (sortBy === 'priority') return (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9);
      if (sortBy === 'sla') return (a.slaDeadlineMs || 0) - (b.slaDeadlineMs || 0);
      if (sortBy === 'oldest') return (a.createdAtMs || 0) - (b.createdAtMs || 0);
      return (b.createdAtMs || 0) - (a.createdAtMs || 0);
    });
  }, [baseTickets, search, statusFilter, priorityFilter, categoryFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const heading =
    mode === 'assignments'
      ? 'My assignments'
      : user?.role === 'employee'
      ? 'My tickets'
      : 'All tickets';
  const subtitle =
    mode === 'assignments'
      ? 'Tickets currently assigned to you.'
      : user?.role === 'employee'
      ? 'Track all IT support requests you have submitted.'
      : 'Search, filter, prioritize, and manage organization IT support tickets.';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
            {heading}
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/tickets/new')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New ticket
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Filter by ID, subject, employee..."
            aria-label="Filter tickets"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          aria-label="Filter by status"
          className="h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
        >
          <option value="All">All statuses</option>
          {TICKET_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}
          aria-label="Filter by priority"
          className="h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
        >
          <option value="All">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>

        <div className="flex gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
            aria-label="Filter by category"
            className="flex-1 min-w-0 h-10 px-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
          >
            <option value="All">All categories</option>
            {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort tickets"
            className="h-10 px-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="priority">Priority</option>
            <option value="sla">SLA deadline</option>
          </select>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl overflow-hidden">
        <TicketTable
          tickets={paged}
          slaPolicies={slaPolicies}
          loading={loading}
          emptyTitle="No matching tickets"
          emptyDescription="Try clearing a filter or submit a new IT support ticket."
        />

        {filtered.length > pageSize && (
          <div className="px-5 py-3 border-t border-[#E1E7EF] dark:border-[#293953] flex items-center justify-between text-xs text-[#64748B] dark:text-[#AAB7CE]">
            <span className="tabular-nums">
              Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] disabled:opacity-40 text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] disabled:opacity-40 text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
