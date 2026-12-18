'use client';

import { useState, useEffect } from 'react';
import {
  HELP_SECTIONS,
  TOPIC_GROUPS,
  MISSING_FEATURES,
  SUGGESTED_CHIPS,
  type HelpSection,
} from './help-content';
import {
  adminInputClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
  adminEyebrowClassName,
} from '../styles';

function matches(section: HelpSection, query: string): boolean {
  const q = query.toLowerCase();
  if (section.title.toLowerCase().includes(q)) return true;
  if (section.purpose.toLowerCase().includes(q)) return true;
  if (section.canDo.some((item) => item.toLowerCase().includes(q))) return true;
  if (
    section.concepts.some(
      (c) => c.term.toLowerCase().includes(q) || c.meaning.toLowerCase().includes(q),
    )
  )
    return true;
  return false;
}

export function HelpSearchFilter() {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>('[data-help-section]');
    els.forEach((el) => {
      const id = el.dataset.helpSection!;
      const section = HELP_SECTIONS.find((s) => s.id === id);
      if (!section) return;
      el.hidden = query.length > 0 && !matches(section, query);
    });
  }, [query]);

  const isFiltering = query.length > 0;

  return (
    <>
      {/* Search */}
      <div className={adminPanelClassName}>
        <input
          type="search"
          placeholder="Tìm trong hướng dẫn: ví dụ SKU, trả thiếu, Telegram..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={`${adminInputClassName} w-full`}
          aria-label="Tìm trong hướng dẫn"
        />
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setQuery(chip)}
              className="inline-flex min-h-9 items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-8"
            >
              {chip}
            </button>
          ))}
          {isFiltering && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="inline-flex min-h-9 items-center rounded-full border border-dashed border-border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted lg:min-h-8"
            >
              Xoá bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* Topic groups — hidden during search */}
      {!isFiltering && (
        <nav aria-labelledby="theo-chu-de" className={adminPanelClassName}>
          <h3 id="theo-chu-de" className={adminPanelTitleClassName}>
            Theo chủ đề
          </h3>
          <div className="flex flex-col gap-5">
            {TOPIC_GROUPS.map((group) => (
              <div key={group.id} className="flex flex-col gap-2">
                <h4 className={adminEyebrowClassName}>{group.title}</h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {group.sectionIds.map((sectionId) => {
                    const section = HELP_SECTIONS.find((s) => s.id === sectionId);
                    if (!section) return null;
                    return (
                      <a
                        key={sectionId}
                        href={`#${sectionId}`}
                        className="flex flex-col gap-1 rounded-xl border border-border p-3 transition-colors hover:bg-surface-muted"
                      >
                        <span className="text-sm font-medium">{section.title}</span>
                        <span className="line-clamp-2 text-xs text-muted-foreground">
                          {section.use}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Missing features */}
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <h4 className={adminEyebrowClassName}>Chưa có trong hướng dẫn</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {MISSING_FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className="flex flex-col gap-1 rounded-xl border border-dashed border-border p-3"
                >
                  <span className="text-sm font-medium text-muted-foreground">{feature.title}</span>
                  <span className="text-xs text-muted-foreground">{feature.note}</span>
                  <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground/60">
                    Cần viết thêm
                  </span>
                </div>
              ))}
            </div>
          </div>
        </nav>
      )}
    </>
  );
}
