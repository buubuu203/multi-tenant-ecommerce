import type { ReactNode } from "react";
import { adminHelpTextClassName } from "./styles";
import { PageHelpButton } from "./PageHelpButton";

/**
 * The top of every admin page: what this screen is, what it is for, and
 * the actions that belong to it.
 *
 * Previously each page opened with a bare <h2> and then dropped straight
 * into controls, so there was no consistent place to look for "what can I
 * do here" — and actions ended up wherever they were built. Giving every
 * page the same header means an operator learns the shape once.
 *
 * `actions` is a slot rather than a prop list so a page can pass whatever
 * it needs, but the ORDER is fixed by the layout: description under the
 * title, actions trailing on desktop and wrapping beneath on narrow
 * screens, which is what keeps 375px free of horizontal overflow.
 */
/** Board 10: every admin tab's h1 ends with a period ("Đơn hàng.",
 * "Thanh toán.", "Cửa hàng hôm nay."…) — a short declarative line, not a
 * label. Added here rather than in each page's own `title="…"` string so
 * the 9 main tabs cannot drift out of sync with each other one at a
 * time. Left alone when the title already ends in its own punctuation
 * (so "Cửa hàng hôm nay." isn't double-dotted) or when the caller opts
 * out via `titleIsProperNoun` — a customer's name or an order's id reads
 * oddly with a trailing period, so those two detail pages set it. */
function withTrailingPeriod(title: string): string {
  return /[.!?…]\s*$/.test(title) ? title : `${title}.`;
}

export function AdminPageHeader({
  title,
  description,
  actions,
  /** Small count or status shown beside the title, e.g. "3 orders". */
  meta,
  /**
   * The current page's own help-content.ts section id — board 27,
   * section 7. Renders the shared ⓘ button (opens HelpDrawer scoped to
   * this section) as the FIRST action, before whatever the page itself
   * passes in `actions`, matching every board's own header layout.
   * Omitted entirely by pages that genuinely have none yet (see
   * OPEN_QUESTIONS.md) and by the guide page itself, which does not
   * document itself.
   */
  helpSectionId,
  /** Board eyebrow above the h1, e.g. "Kinh doanh · Đơn hàng". */
  eyebrow,
  /**
   * Opts out of the trailing-period rule above — for a title that is a
   * name or an id rather than a page label (a customer's own name, an
   * order's reference), where "Nguyễn Văn A." or "Đơn A1B2C3D4." would
   * read as a typo rather than a sentence.
   */
  titleIsProperNoun = false,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
  helpSectionId?: string;
  eyebrow?: string;
  titleIsProperNoun?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 px-1 pt-1 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow && <p className="admin-kicker">{eyebrow}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {/* h1: the layout no longer renders its own (the store name moved
              into the sidebar card), so the page title is the page's h1. */}
          <h1 className="admin-display">
            {titleIsProperNoun ? title : withTrailingPeriod(title)}
          </h1>
          {meta}
        </div>
        {description && <p className={`${adminHelpTextClassName} max-w-3xl text-[15px]`}>{description}</p>}
      </div>
      {(helpSectionId || actions) && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {helpSectionId && <PageHelpButton sectionId={helpSectionId} />}
          {actions}
        </div>
      )}
    </div>
  );
}
