export default function PolicyLoading() {
  return (
    <main aria-busy="true" aria-label="Loading" className="flex flex-1 flex-col gap-6 py-2">
      <div className="h-8 w-56 animate-pulse rounded bg-surface-muted" />
      <div
        className="flex flex-col gap-3 p-6 sm:p-8 animate-pulse"
        style={{ borderRadius: 'var(--radius-card)', background: 'var(--surface, var(--glass-hi))' }}
      >
        <div className="h-4 w-full max-w-md rounded bg-surface-muted" />
        <div className="h-4 w-3/4 rounded bg-surface-muted" />
      </div>
    </main>
  );
}
