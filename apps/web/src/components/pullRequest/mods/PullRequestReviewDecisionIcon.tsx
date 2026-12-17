import type { PullRequestReviewMark } from "@t3tools/client-runtime/thread-pull-requests";

import { cn } from "~/lib/utils";

import { reviewDecisionPresentation } from "../pullRequestPresentation";

/** The bare review icon, for places that already own a tooltip; nothing without a decision. */
export function PullRequestReviewDecisionIcon({
  decision,
  className,
}: {
  decision: PullRequestReviewMark | null;
  className?: string | undefined;
}) {
  if (decision === null) return null;
  const presentation = reviewDecisionPresentation(decision);
  return (
    <presentation.Icon
      aria-hidden
      className={cn("shrink-0", presentation.toneClassName, className)}
    />
  );
}
