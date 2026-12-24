export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      {Icon && (
        <div className="w-12 h-12 rounded-xl bg-[#EEEDFF] dark:bg-[#23265A] text-[#4D54D6] dark:text-[#C7CBFF] flex items-center justify-center mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#17233D] dark:text-white">
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#AAB7CE] max-w-md">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
