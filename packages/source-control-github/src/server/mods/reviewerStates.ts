import type { PullRequestReviewDecision } from "@t3tools/contracts";
import type {
  ProviderReviewerStates,
  ProviderReviewState,
} from "@t3tools/source-control-core/server/PullRequestProvider";

import type {
  LatestReviewsNodesPullRequestReview,
  PullRequestSummaryFieldsCommitsNodesPullRequestCommit,
  ReviewRequest,
} from "../pullRequestBatches.graphql.ts";

function toLatestReviewState(state: string): ProviderReviewState {
  switch (state) {
    case "APPROVED":
      return "approved";
    case "CHANGES_REQUESTED":
      return "changes-requested";
    default:
      return "other";
  }
}

export function toReviewerStates(
  reviewRequests: ReadonlyArray<ReviewRequest>,
  latestReviews: ReadonlyArray<LatestReviewsNodesPullRequestReview>,
): ProviderReviewerStates {
  return {
    requested: reviewRequests.flatMap(({ requestedReviewer }) =>
      requestedReviewer?.__typename === "User" ? [requestedReviewer.login] : [],
    ),
    latest: latestReviews.flatMap((review) =>
      review.author === null || review.isMinimized
        ? []
        : [{ login: review.author.login, state: toLatestReviewState(review.state) }],
    ),
  };
}

/** GitHub counts only the branch-protection minimum; an unsatisfied review gate means more owners must still approve. */
export function withReviewGate(
  decision: PullRequestReviewDecision | null,
  commits: ReadonlyArray<PullRequestSummaryFieldsCommitsNodesPullRequestCommit>,
): PullRequestReviewDecision | null {
  if (decision !== "approved") return decision;
  const gate = commits[0]?.commit.status?.reviewGate;
  return gate === null || gate === undefined || gate.state === "SUCCESS"
    ? decision
    : "review-required";
}
