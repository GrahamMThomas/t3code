import type { PullRequestReviewDecision, PullRequestViewerReview } from "@t3tools/contracts";
import { makeThreadPullRequests } from "@t3tools/source-control-core/shared/threadPullRequests";

import { sourceControlClients } from "./sourceControlClients.ts";

export {
  threadPullRequestSearchTerms,
  visibleThreadPullRequests,
} from "@t3tools/shared/threadPullRequests";
export {
  pullRequestListLines,
  type PullRequestListLine,
  type ThreadCurrentPullRequest,
  type ThreadPullRequestBadge,
  type ThreadPullRequestChain,
} from "@t3tools/source-control-core/shared/threadPullRequests";

export const {
  normalizeThreadPullRequestKey,
  legacyThreadPullRequestKey,
  threadPullRequestKeysEqual,
  threadPullRequestKeyOf,
  resolveThreadCurrentPullRequest,
  resolveThreadCurrentPullRequestLink,
  resolveThreadPullRequestChains,
  resolveThreadPullRequestBadge,
  threadPullRequestsOf,
  applyThreadPullRequestLinkUpdate,
} = makeThreadPullRequests(sourceControlClients);

/** What a pull request's review icon shows: the viewer's own state, else the overall decision. */
export type PullRequestReviewMark =
  | PullRequestReviewDecision
  | "review-requested"
  | "re-review-requested";

export function reviewMarkOf(pullRequest: {
  readonly reviewDecision?: PullRequestReviewDecision | null | undefined;
  readonly viewerReview?: PullRequestViewerReview | undefined;
}): PullRequestReviewMark | null {
  switch (pullRequest.viewerReview) {
    case undefined:
      return pullRequest.reviewDecision ?? null;
    case "none":
      return null;
    case "requested":
      return "review-requested";
    case "re-requested":
      return "re-review-requested";
    case "approved":
    case "changes-requested":
      return pullRequest.viewerReview;
  }
}
