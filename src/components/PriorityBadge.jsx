const PRIORITY_STYLES = {
  Critical: 'bg-[#FEE9E7] text-[#B42318] dark:bg-[#3D1816] dark:text-[#FCA5A5]',
  High: 'bg-[#FFF3E1] text-[#B45309] dark:bg-[#3A280A] dark:text-[#FCD34D]',
  Medium: 'bg-[#EEEDFF] text-[#4D54D6] dark:bg-[#23265A] dark:text-[#C7CBFF]',
  Low: 'bg-[#EEF2F6] text-[#475569] dark:bg-[#1F2C45] dark:text-[#94A3B8]',
};

export function PriorityBadge({ priority }) {
  const style = PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${style}`}>
      {priority || 'Medium'}
    </span>
  );
}
