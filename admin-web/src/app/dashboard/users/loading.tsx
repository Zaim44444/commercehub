export default function Loading() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading accounts</span>
      <div className="h-9 w-48 animate-pulse rounded-lg bg-muted" />
      <div className="space-y-5 rounded-xl border bg-card p-5">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="h-12 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  );
}
