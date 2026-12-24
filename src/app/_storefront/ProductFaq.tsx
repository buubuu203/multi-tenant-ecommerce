'use client';

import { useState } from 'react';
import { Icon } from './Icon';

type FaqItem = { q: string; a: string };

const DEFAULT_FAQ: FaqItem[] = [
  {
    q: 'faq.shippingQ',
    a: 'faq.shippingA',
  },
  {
    q: 'faq.returnQ',
    a: 'faq.returnA',
  },
  {
    q: 'faq.customQ',
    a: 'faq.customA',
  },
  {
    q: 'faq.paymentQ',
    a: 'faq.paymentA',
  },
];

export function ProductFaq({ dict }: { dict: Record<string, string> }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section
      className="flex flex-col gap-1 border-t pt-8"
      style={{ borderColor: 'var(--divider)' }}
      aria-labelledby="product-faq-title"
    >
      <span className="eyebrow">{dict['faq.eyebrow']}</span>
      <h2 id="product-faq-title" className="title-card" style={{ fontSize: '26px', margin: '0 0 12px' }}>
        {dict['faq.title']}
      </h2>
      <div className="flex flex-col">
        {DEFAULT_FAQ.map((item, i) => {
          const isOpen = openIndex === i;
          return (
            <div
              key={item.q}
              style={{ borderBottom: '1px solid var(--divider)' }}
            >
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 py-4 text-left text-sm font-medium"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : i)}
              >
                {dict[item.q]}
                <Icon
                  name="chevron"
                  size={14}
                  style={{
                    transform: isOpen ? 'rotate(270deg)' : 'rotate(90deg)',
                    transition: 'transform 0.2s',
                    flexShrink: 0,
                  }}
                />
              </button>
              <div
                className="overflow-hidden text-sm transition-all duration-200"
                style={{
                  maxHeight: isOpen ? '200px' : '0',
                  opacity: isOpen ? 1 : 0,
                  color: 'var(--ink-2)',
                  paddingBottom: isOpen ? '16px' : '0',
                  lineHeight: 1.6,
                }}
              >
                {dict[item.a]}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
