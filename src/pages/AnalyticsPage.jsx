import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Clock, Star, CheckCircle2, Users } from 'lucide-react';
import { DashboardCard } from '../components/DashboardCard.jsx';
import { TicketVolumeChart } from '../components/TicketVolumeChart.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import {
  computeDashboardStats,
  buildBreakdownByField,
  buildPriorityDistribution,
} from '../utils/workflow.js';
import { computeSlaCompliance } from '../utils/sla.js';

const CHART_COLORS = ['#4D54D6', '#087F83', '#D97706', '#B42318', '#64748B', '#2563EB'];

export function AnalyticsPage() {
  const { tickets, members, slaPolicies } = useAppData();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const stats = computeDashboardStats(tickets);
  const sla = computeSlaCompliance(tickets, Date.now(), slaPolicies);
  const byCategory = buildBreakdownByField(tickets, 'category').slice(0, 6);
  const byDepartment = buildBreakdownByField(tickets, 'department').slice(0, 6);
  const byPriority = buildPriorityDistribution(tickets);
  const activeEngineers = members.filter((m) => (m.role === 'engineer' || m.role === 'admin') && m.active !== false).length;

  const engineerWorkload = members
    .filter((m) => m.role === 'engineer' || m.role === 'admin')
    .map((m) => ({
      name: m.displayName.split(' ')[0],
      open: tickets.filter((t) => t.assignedEngineerId === m.uid && !['Resolved', 'Closed'].includes(t.status)).length,
      resolved: tickets.filter((t) => t.assignedEngineerId === m.uid && ['Resolved', 'Closed'].includes(t.status)).length,
    }));

  const tooltipStyle = {
    backgroundColor: isDark ? '#131E36' : '#FFFFFF',
    borderColor: isDark ? '#293953' : '#E1E7EF',
    borderRadius: 10,
    fontSize: 12,
    color: isDark ? '#F1F5F9' : '#17233D',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
          Analytics
        </h1>
        <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
          Live operational metrics computed directly from your authorized ticket records.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <DashboardCard
          label="Avg resolution time"
          value={stats.avgResolutionHours > 0 ? `${stats.avgResolutionHours}h` : '—'}
          supporting={`${stats.resolved} resolved tickets`}
          icon={Clock}
          accent="indigo"
        />
        <DashboardCard
          label="SLA compliance"
          value={`${sla.compliancePct}%`}
          supporting={`${sla.breached} breached total`}
          icon={CheckCircle2}
          accent="teal"
        />
        <DashboardCard
          label="Satisfaction rating"
          value={stats.ratedCount > 0 ? `${stats.avgSatisfaction}/5` : '—'}
          supporting={`${stats.ratedCount} employee ratings`}
          icon={Star}
          accent="amber"
        />
        <DashboardCard
          label="Active engineers"
          value={activeEngineers}
          supporting="Available support capacity"
          icon={Users}
          accent="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <TicketVolumeChart tickets={tickets} />
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
          <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white mb-1">
            Priority distribution
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mb-3">
            Tickets grouped by current priority tier
          </p>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byPriority} dataKey="count" nameKey="name" innerRadius={56} outerRadius={86} paddingAngle={3}>
                  {byPriority.map((entry, idx) => (
                    <Cell key={entry.name} fill={['#64748B', '#4D54D6', '#D97706', '#B42318'][idx % 4]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
          <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white mb-4">
            Tickets by category
          </h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory} layout="vertical" margin={{ left: 20, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#293953' : '#E1E7EF'} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: isDark ? '#AAB7CE' : '#64748B', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fill: isDark ? '#E2E8F0' : '#17233D', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" fill="#4D54D6" radius={[0, 5, 5, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
          <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white mb-4">
            Engineer workload
          </h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={engineerWorkload} margin={{ left: -16, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#293953' : '#E1E7EF'} />
                <XAxis dataKey="name" tick={{ fill: isDark ? '#AAB7CE' : '#64748B', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: isDark ? '#AAB7CE' : '#64748B', fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="open" name="Active" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="resolved" name="Resolved" fill="#087F83" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
        <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white mb-4">
          Tickets by department
        </h2>
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byDepartment} margin={{ left: -16, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#293953' : '#E1E7EF'} />
              <XAxis dataKey="name" tick={{ fill: isDark ? '#AAB7CE' : '#64748B', fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fill: isDark ? '#AAB7CE' : '#64748B', fontSize: 12 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" radius={[5, 5, 0, 0]} maxBarSize={36}>
                {byDepartment.map((entry, idx) => (
                  <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
