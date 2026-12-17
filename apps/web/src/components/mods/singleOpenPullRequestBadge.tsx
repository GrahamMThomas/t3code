import type { ThreadPullRequestBadge } from "@t3tools/client-runtime/thread-pull-requests";
import type { ReactNode } from "react";

import type { ThreadPullRequestBadgePresentation } from "../ThreadStatusIndicators";

type SingleOpenBadge = Extract<ThreadPullRequestBadge, { kind: "single-open" }>;

export function opensLinkedList(badge: ThreadPullRequestBadge | null): boolean {
  if (badge === null) return false;
  switch (badge.kind) {
    case "stack":
    case "single-open":
      return true;
    case "pull-request":
      return badge.others > 0;
  }
}

/** One open PR among several links: its number, plus a count of every linked PR. */
export function withSingleOpenCount(
  single: ThreadPullRequestBadgePresentation,
  badge: SingleOpenBadge,
  label: string,
): ThreadPullRequestBadgePresentation {
  return {
    ...single,
    label,
    text: `${single.text} +${badge.total}`,
    more: badge.total - 1,
  };
}

/** The number opens the one open PR; the count beside it opens every linked PR. */
export function SingleOpenPullRequestBadges({
  badge,
  single,
  combined,
  renderBadge,
}: {
  badge: SingleOpenBadge;
  single: ThreadPullRequestBadgePresentation | null;
  combined: ThreadPullRequestBadgePresentation;
  renderBadge: (presentation: ThreadPullRequestBadgePresentation, opensList: boolean) => ReactNode;
}) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {single === null ? null : renderBadge(single, false)}
      {renderBadge(
        { ...combined, Icon: null, text: `+${badge.total}`, reviewDecision: null },
        true,
      )}
    </span>
  );
}
