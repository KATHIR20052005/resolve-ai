export function DashboardCard({ label, value, supporting, icon: Icon, accent = 'indigo' }) {
  const accents = {
    indigo: 'bg-[#EEEDFF] text-[#4D54D6] dark:bg-[#23265A] dark:text-[#C7CBFF]',
    amber: 'bg-[#FFF3E1] text-[#B45309] dark:bg-[#3A280A] dark:text-[#FCD34D]',
    teal: 'bg-[#E4F5F2] text-[#087F83] dark:bg-[#0B2E30] dark:text-[#5EEAD4]',
    green: 'bg-[#E7F6EC] text-[#15803D] dark:bg-[#0F2F1D] dark:text-[#86EFAC]',
    red: 'bg-[#FEE9E7] text-[#B42318] dark:bg-[#3D1816] dark:text-[#FCA5A5]',
  };
  return (
    <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5 flex flex-col justify-between transition-colors">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-[#64748B] dark:text-[#AAB7CE]">
          {label}
        </span>
        {Icon && (
          <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${accents[accent] || accents.indigo}`}>
            <Icon className="w-[18px] h-[18px]" />
          </span>
        )}
      </div>
      <div className="mt-3">
        <div className="text-[32px] leading-tight font-bold tracking-tight text-[#17233D] dark:text-white tabular-nums">
          {value}
        </div>
        {supporting && (
          <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#AAB7CE]">
            {supporting}
          </p>
        )}
      </div>
    </div>
  );
}
