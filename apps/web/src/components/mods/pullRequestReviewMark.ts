import type { PullRequestReviewMark } from "@t3tools/client-runtime/thread-pull-requests";
import type { PullRequestState } from "@t3tools/contracts";
import { msg } from "gt-react";

import type { MessageResolver } from "~/i18n/messages";

import { reviewDecisionPresentation } from "../pullRequest/pullRequestPresentation";

/** Approvals only gate an open, non-draft PR, so only then is its review state shown. */
export function gatingReviewDecision(
  pr: {
    readonly state: PullRequestState;
    readonly isDraft?: boolean | undefined;
    readonly reviewDecision?: PullRequestReviewMark | null | undefined;
  } | null,
): PullRequestReviewMark | null {
  if (pr === null || pr.state !== "open" || pr.isDraft === true) return null;
  return pr.reviewDecision ?? null;
}

export function withReviewTooltipLead(
  lead: string,
  decision: PullRequestReviewMark | null,
  resolve: MessageResolver,
): string {
  if (decision === null) return lead;
  return resolve(
    msg`${{ lead }} · ${{ review: resolve(reviewDecisionPresentation(decision).label) }}`,
  );
}
