import Link from 'next/link';

type Crumb = { label: string; href?: string };

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm" style={{ color: 'var(--ink-2)' }}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden="true">›</span>}
            {item.href ? (
              <Link href={item.href} className="hover:underline underline-offset-2">
                {item.label}
              </Link>
            ) : (
              <span style={{ color: 'var(--ink)' }}>{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
