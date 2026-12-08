import type { PullRequestViewerReview } from "@t3tools/contracts";
import type { ProviderReviewerStates } from "@t3tools/source-control-core/server/PullRequestProvider";

/**
 * The viewer's own review state on someone else's pull request; undefined on their own or when
 * the viewer is unknown. A submitted review clears its author's request, so a request alongside an
 * earlier review means the author asked again.
 */
export function viewerReviewOf(input: {
  readonly author: string | null;
  readonly viewer: string | null;
  readonly reviewers: ProviderReviewerStates;
}): PullRequestViewerReview | undefined {
  const viewer = input.viewer?.toLowerCase() ?? null;
  if (viewer === null || input.author?.toLowerCase() === viewer) return undefined;
  const isViewer = (login: string) => login.toLowerCase() === viewer;
  const latest = input.reviewers.latest.find((review) => isViewer(review.login));
  if (input.reviewers.requested.some(isViewer)) {
    return latest === undefined ? "requested" : "re-requested";
  }
  switch (latest?.state) {
    case "approved":
      return "approved";
    case "changes-requested":
      return "changes-requested";
    default:
      return "none";
  }
}
