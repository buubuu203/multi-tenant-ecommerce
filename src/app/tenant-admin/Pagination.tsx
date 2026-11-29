import Link from "next/link";

// Shared by Catalog and Orders — plain <Link>s carrying every current
// query param forward except `page`, so switching pages never silently
// drops an active search/status filter. No client JS needed.
export function Pagination({
  basePath,
  searchParams,
  page,
  pageSize,
  totalCount,
  /**
   * Board 10 (Admin-Customers): "Hiển thị a đến b trong N" instead of
   * "Trang X / Y · N kết quả" — the range a merchant actually sees on
   * this page, rather than a page index. Every other caller (Orders,
   * Catalog) is unaffected: this defaults to false, so their rendered
   * text is byte-identical to before this prop existed.
   */
  showRange = false,
}: {
  basePath: string;
  searchParams: Record<string, string | string[] | undefined>;
  page: number;
  pageSize: number;
  totalCount: number;
  showRange?: boolean;
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (totalPages <= 1) return null;

  function hrefFor(targetPage: number): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === "page" || value === undefined) continue;
      if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
      else params.set(key, value);
    }
    params.set("page", String(targetPage));
    return `${basePath}?${params.toString()}`;
  }

  const isFirstPage = page <= 1;
  const isLastPage = page >= totalPages;
  const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
  const rangeFrom = (page - 1) * pageSize + 1;
  const rangeTo = Math.min(page * pageSize, totalCount);

  return (
    <nav aria-label="Phân trang" className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
      <span>
        {showRange ? (
          <>
            Hiển thị {rangeFrom} đến {rangeTo} trong {totalCount}
          </>
        ) : (
          <>
            Trang {page} / {totalPages} · {totalCount} kết quả
          </>
        )}
      </span>
      <div className="flex gap-1">
        <Link
          href={hrefFor(Math.max(1, page - 1))}
          aria-disabled={isFirstPage}
          aria-label="Trang trước"
          // aria-disabled alone doesn't stop keyboard focus/activation —
          // tabIndex removes it from the tab order entirely when disabled,
          // matching what pointer-events-none already does for a mouse.
          tabIndex={isFirstPage ? -1 : undefined}
          className={`rounded-md border border-border px-2.5 py-1 transition-colors ${focusRing} ${
            isFirstPage ? "pointer-events-none opacity-40" : "hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          ‹ Trước
        </Link>
        <Link
          href={hrefFor(Math.min(totalPages, page + 1))}
          aria-disabled={isLastPage}
          aria-label="Trang sau"
          tabIndex={isLastPage ? -1 : undefined}
          className={`rounded-md border border-border px-2.5 py-1 transition-colors ${focusRing} ${
            isLastPage ? "pointer-events-none opacity-40" : "hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          Sau ›
        </Link>
      </div>
    </nav>
  );
}
