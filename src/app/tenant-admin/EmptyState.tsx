import Link from 'next/link';
import type { ReactNode } from 'react';
import { adminPanelTitleClassName, adminButtonSecondaryClassName } from './styles';

/**
 * A shared empty state: a title, WHY the list is empty, and a button that
 * does the next thing — never just a bare "0" or "Nothing here" (board
 * 27, section 5: "Trạng thái rỗng có việc tiếp theo").
 *
 * Several pages already wrote this pattern inline by hand (banners' "No
 * banners yet", fulfillment's "Nothing in this view", catalog's "No
 * variant options yet") — this does not replace that existing, already
 * correct copy; it gives a later page the same shape without re-deriving
 * it, and gives P1's verification something concrete to render.
 */
export function EmptyState({
  title,
  reason,
  action,
}: {
  title: string;
  /** Why it's empty right now — a fact, not a guess. */
  reason: ReactNode;
  action?: { label: string; href: string } | { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface-muted p-4">
      <p className={adminPanelTitleClassName}>{title}</p>
      <p className="text-xs text-muted-foreground">{reason}</p>
      {action &&
        ('href' in action ? (
          <Link href={action.href} className={`${adminButtonSecondaryClassName} w-fit`}>
            {action.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={action.onClick}
            className={`${adminButtonSecondaryClassName} w-fit`}
          >
            {action.label}
          </button>
        ))}
    </div>
  );
}
