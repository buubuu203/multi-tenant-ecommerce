export default function ProductDetailLoading() {
  return (
    <main aria-busy="true" aria-label="Loading" className="flex flex-1 flex-col">
      {/* Header skeleton */}
      <div className="flex h-14 items-center gap-3 border-b border-border px-4">
        <div className="h-5 w-5 animate-pulse rounded bg-surface-muted" />
        <div className="h-5 w-24 animate-pulse rounded bg-surface-muted" />
      </div>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 md:flex-row">
        {/* Image carousel skeleton */}
        <div className="flex-1">
          <div className="aspect-square w-full animate-pulse rounded-2xl bg-surface-muted" />
          <div className="mt-3 flex gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="size-16 animate-pulse rounded-xl bg-surface-muted" />
            ))}
          </div>
        </div>

        {/* Product info skeleton */}
        <div className="flex flex-1 flex-col gap-4">
          <div className="h-7 w-3/4 animate-pulse rounded bg-surface-muted" />
          <div className="h-5 w-1/3 animate-pulse rounded bg-surface-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-surface-muted" />
          <div className="mt-4 flex gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-9 w-20 animate-pulse rounded-full bg-surface-muted" />
            ))}
          </div>
          <div className="mt-4 h-12 w-full animate-pulse rounded-xl bg-surface-muted" />
        </div>
      </div>
    </main>
  );
}
