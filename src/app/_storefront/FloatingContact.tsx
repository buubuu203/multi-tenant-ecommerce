'use client';

export function FloatingContact({ zaloUrl }: { zaloUrl: string }) {
  return (
    <a
      href={zaloUrl}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat Zalo"
      className="fixed bottom-5 right-5 flex size-14 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{
        zIndex: 35,
        background: '#0068FF',
        color: '#fff',
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width={28}
        height={28}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    </a>
  );
}
