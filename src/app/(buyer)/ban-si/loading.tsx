export default function BanSiLoading() {
  return (
    <main aria-busy="true" aria-label="Loading" className="flex flex-1 flex-col gap-10 py-2">
      <div className="flex flex-col gap-3">
        <div className="h-8 w-72 animate-pulse rounded bg-surface-muted" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-surface-muted" />
      </div>
      <div className="flex flex-col gap-4">
        <div className="h-6 w-48 animate-pulse rounded bg-surface-muted" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-4 py-4" style={{ borderBottom: '1px solid var(--divider)' }}>
            <div className="h-6 w-6 flex-shrink-0 animate-pulse rounded bg-surface-muted" />
            <div className="flex flex-1 flex-col gap-1">
              <div className="h-4 w-32 animate-pulse rounded bg-surface-muted" />
              <div className="h-3 w-full max-w-sm animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
        ))}
      </div>
      <div
        className="flex flex-col gap-5 p-5 sm:p-8 animate-pulse"
        style={{ borderRadius: 'var(--radius-card)', background: 'var(--surface, var(--glass-hi))' }}
      >
        <div className="h-6 w-56 rounded bg-surface-muted" />
        <div className="h-4 w-full max-w-md rounded bg-surface-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 rounded bg-surface-muted" />
          ))}
        </div>
      </div>
    </main>
  );
}
