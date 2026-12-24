export default function DichVuLoading() {
  return (
    <main aria-busy="true" aria-label="Loading" className="flex flex-1 flex-col gap-10 py-2">
      <div className="flex flex-col gap-2">
        <div className="h-8 w-64 animate-pulse rounded bg-surface-muted" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-surface-muted" />
      </div>
      <div
        className="flex flex-col gap-5 p-6 sm:p-8 animate-pulse"
        style={{ borderRadius: 'var(--radius-card)', background: 'var(--surface, var(--glass-hi))' }}
      >
        <div className="h-6 w-56 rounded bg-surface-muted" />
        <div className="h-4 w-full max-w-lg rounded bg-surface-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-lg border p-4" style={{ borderColor: 'var(--divider)' }}>
              <div className="h-5 w-16 rounded bg-surface-muted" />
              <div className="h-4 w-24 rounded bg-surface-muted" />
              <div className="h-3 w-full rounded bg-surface-muted" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
