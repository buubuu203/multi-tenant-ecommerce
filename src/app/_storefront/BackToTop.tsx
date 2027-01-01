'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function onScroll() {
      setVisible(window.scrollY > 400);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Cuộn lên đầu trang"
      className="fixed flex size-11 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{
        zIndex: 35,
        bottom: '5.5rem',
        right: '1.25rem',
        background: 'var(--surface, #fff)',
        border: '1px solid var(--divider)',
        color: 'var(--ink)',
      }}
    >
      <Icon name="chevron" size={18} style={{ transform: 'rotate(-90deg)' }} />
    </button>
  );
}
