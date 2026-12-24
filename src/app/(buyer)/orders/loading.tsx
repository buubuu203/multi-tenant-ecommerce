export default function OrdersLoading() {
  return (
    <main aria-busy="true" aria-label="Loading" className="flex flex-1 flex-col">
      {/* Header skeleton */}
      <div className="flex h-14 items-center gap-3 border-b border-border px-4">
        <div className="h-5 w-5 animate-pulse rounded bg-surface-muted" />
        <div className="h-5 w-24 animate-pulse rounded bg-surface-muted" />
      </div>

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
        <div className="h-7 w-48 animate-pulse rounded bg-surface-muted" />
        {/* Order lookup form skeleton */}
        <div className="flex flex-col gap-3 rounded-xl border border-border p-6">
          <div className="h-4 w-40 animate-pulse rounded bg-surface-muted" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-surface-muted" />
          <div className="h-10 w-32 animate-pulse rounded-lg bg-surface-muted" />
        </div>
      </div>
    </main>
  );
}
