import Link from 'next/link';

export function AnnouncementBar({
  text,
  url,
}: {
  text: string;
  url: string | null;
}) {
  const content = (
    <span className="text-xs font-medium sm:text-sm">{text}</span>
  );

  return (
    <div
      className="flex items-center justify-center gap-2 px-4 py-2 text-center"
      style={{
        background: 'var(--accent)',
        color: '#fff',
        borderRadius: 'var(--radius-pill)',
      }}
    >
      {url ? (
        <Link href={url} className="underline underline-offset-2 hover:opacity-90">
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  );
}
