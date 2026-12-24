import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Ticket,
  AlertCircle,
  Loader2,
  CheckCircle2,
  MessageSquareText,
  BookOpen,
  Database,
} from 'lucide-react';
import { DashboardCard } from '../components/DashboardCard.jsx';
import { TicketVolumeChart } from '../components/TicketVolumeChart.jsx';
import { SLAPerformance } from '../components/SLAPerformance.jsx';
import { TicketTable } from '../components/TicketTable.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { computeDashboardStats } from '../utils/workflow.js';
import { computeSlaCompliance } from '../utils/sla.js';

export function DashboardPage() {
  const { tickets, knowledgeBase, slaPolicies, loading, seedSamples } = useAppData();
  const { user, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const stats = computeDashboardStats(tickets);
  const slaStats = computeSlaCompliance(tickets, Date.now(), slaPolicies);
  const recentTickets = tickets.slice(0, 6);
  const isEmployee = user?.role === 'employee';

  const handleSeedKb = async () => {
    try {
      await seedSamples();
      showToast('Starter knowledge base guides added to Firestore.');
    } catch (err) {
      showToast(err?.message || 'Unable to seed sample articles.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row (Exact Figma Screen 1) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-tight font-bold tracking-tight text-[#17233D] dark:text-white">
            IT support overview
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
            Monitor ticket activity, service levels and team performance.
          </p>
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

      {/* 4 KPI Cards in One Desktop Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <DashboardCard
          label="Total tickets"
          value={stats.total}
          supporting={isEmployee ? 'Your submitted requests' : `${stats.unassigned} currently unassigned`}
          icon={Ticket}
          accent="indigo"
        />
        <DashboardCard
          label="Open tickets"
          value={stats.open}
          supporting={stats.critical > 0 ? `${stats.critical} critical priority` : 'No critical backlog'}
          icon={AlertCircle}
          accent={stats.critical > 0 ? 'red' : 'amber'}
        />
        <DashboardCard
          label="In progress"
          value={stats.inProgress}
          supporting={`${slaStats.attention} approaching SLA target`}
          icon={Loader2}
          accent="teal"
        />
        <DashboardCard
          label="Resolved"
          value={stats.resolved}
          supporting={
            stats.avgResolutionHours > 0
              ? `Avg ${stats.avgResolutionHours}h resolution time`
              : 'No resolved timing yet'
          }
          icon={CheckCircle2}
          accent="green"
        />
      </div>

      {/* Employee Quick Actions Strip */}
      {isEmployee && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <button
            type="button"
            onClick={() => navigate('/assistant')}
            className="text-left bg-[#E4F5F2] dark:bg-[#0B2D2E] border border-[#BDE5DE] dark:border-[#145355] rounded-xl p-5 flex items-center gap-4 hover:opacity-95 transition-opacity"
          >
            <div className="w-11 h-11 rounded-lg bg-[#087F83] text-white flex items-center justify-center shrink-0">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-semibold text-[#17233D] dark:text-white">
                Ask Resolve Assistant
              </div>
              <div className="text-xs text-[#087F83] dark:text-[#5EEAD4] mt-0.5">
                Step-by-step AI troubleshooting for Wi-Fi, VPN, email, and printers
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/knowledge-base')}
            className="text-left bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5 flex items-center gap-4 hover:border-[#4D54D6]/40 transition-colors"
          >
            <div className="w-11 h-11 rounded-lg bg-[#EEEDFF] dark:bg-[#23265A] text-[#4D54D6] dark:text-[#C7CBFF] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-semibold text-[#17233D] dark:text-white">
                Browse Knowledge Base
              </div>
              <div className="text-xs text-[#64748B] dark:text-[#AAB7CE] mt-0.5">
                {knowledgeBase.length} published IT guides and self-service fixes
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Two Analytics Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <TicketVolumeChart tickets={tickets} />
        </div>
        <div className="lg:col-span-5">
          <SLAPerformance tickets={tickets} slaPolicies={slaPolicies} />
        </div>
      </div>

      {/* Recent Tickets Table */}
      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E1E7EF] dark:border-[#293953] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white">
              Recent tickets
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mt-0.5">
              Latest updates across your authorized ticket queue
            </p>
          </div>
          <Link
            to="/tickets"
            className="px-3.5 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-xs font-semibold text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47] transition-colors whitespace-nowrap shrink-0"
          >
            View all
          </Link>
        </div>

        <TicketTable
          tickets={recentTickets}
          slaPolicies={slaPolicies}
          loading={loading}
          emptyTitle="No tickets yet"
          emptyDescription="Submit your first IT support ticket to track troubleshooting, SLA targets, and resolution."
          emptyAction={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/tickets/new')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                Create ticket
              </button>
              {!isDemoMode && user?.role === 'admin' && knowledgeBase.length === 0 && (
                <button
                  type="button"
                  onClick={handleSeedKb}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm font-medium text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                >
                  <Database className="w-4 h-4" />
                  Load starter KB guides
                </button>
              )}
            </div>
          }
        />
      </div>
    </div>
  );
}
