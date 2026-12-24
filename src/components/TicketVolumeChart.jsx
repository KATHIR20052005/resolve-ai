import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { buildSevenDayVolumeSeries } from '../utils/workflow.js';
import { useTheme } from '../context/ThemeContext.jsx';

export function TicketVolumeChart({ tickets = [] }) {
  const { theme } = useTheme();
  const data = buildSevenDayVolumeSeries(tickets);
  const isDark = theme === 'dark';

  return (
    <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="text-[18px] font-semibold text-[#17233D] dark:text-white">
            Ticket volume
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mt-0.5">
            Created and resolved tickets over the last 7 days
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barGap={6}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#293953' : '#E1E7EF'} />
            <XAxis
              dataKey="label"
              tick={{ fill: isDark ? '#AAB7CE' : '#64748B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: isDark ? '#AAB7CE' : '#64748B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(77,84,214,0.05)' }}
              contentStyle={{
                backgroundColor: isDark ? '#131E36' : '#FFFFFF',
                borderColor: isDark ? '#293953' : '#E1E7EF',
                borderRadius: 10,
                fontSize: 12,
                color: isDark ? '#F1F5F9' : '#17233D',
              }}
            />
            <Legend
              iconType="circle"
              wrapperStyle={{ fontSize: 12, paddingTop: 10 }}
            />
            <Bar dataKey="created" name="Created" fill="#4D54D6" radius={[5, 5, 0, 0]} maxBarSize={26} />
            <Bar dataKey="resolved" name="Resolved" fill="#087F83" radius={[5, 5, 0, 0]} maxBarSize={26} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
