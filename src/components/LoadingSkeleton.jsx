export function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3 animate-pulse" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 rounded-lg bg-[#E9EEF5] dark:bg-[#1E2C47]"
        />
      ))}
    </div>
  );
}
