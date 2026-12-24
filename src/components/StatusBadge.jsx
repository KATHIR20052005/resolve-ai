const STATUS_STYLES = {
  Open: 'bg-[#EEEDFF] text-[#4D54D6] dark:bg-[#23265A] dark:text-[#C7CBFF]',
  Assigned: 'bg-[#E0ECFF] text-[#1D4ED8] dark:bg-[#1A2D54] dark:text-[#93C5FD]',
  'In Progress': 'bg-[#E4F5F2] text-[#087F83] dark:bg-[#0B2E30] dark:text-[#5EEAD4]',
  'Waiting for Employee': 'bg-[#FFF3E1] text-[#B45309] dark:bg-[#3A280A] dark:text-[#FCD34D]',
  Escalated: 'bg-[#FEE9E7] text-[#B42318] dark:bg-[#3D1816] dark:text-[#FCA5A5]',
  Resolved: 'bg-[#E7F6EC] text-[#15803D] dark:bg-[#0F2F1D] dark:text-[#86EFAC]',
  Closed: 'bg-[#EEF2F6] text-[#475569] dark:bg-[#1F2C45] dark:text-[#94A3B8]',
  Reopened: 'bg-[#FFF3E1] text-[#B45309] dark:bg-[#3A280A] dark:text-[#FCD34D]',
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.Open;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${style}`}>
      {status || 'Open'}
    </span>
  );
}
