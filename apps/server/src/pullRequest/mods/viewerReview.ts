import type { PullRequestRef, PullRequestSummary } from "@t3tools/contracts";
import type {
  ProviderChangeRequestDetail,
  ProviderChangeRequestSummary,
} from "@t3tools/source-control-core/server/PullRequestProvider";
import * as Effect from "effect/Effect";

import { viewerReviewOf } from "../pullRequestViewerReview.ts";

type ViewerOf<P> = (project: P) => Effect.Effect<string | null>;

/** The signed-in login on the pull request's host; null when it cannot be resolved. */
export const makeViewerLogin =
  <P, E, R>(
    requireProject: (ref: PullRequestRef) => Effect.Effect<P, E, R>,
    viewerOf: ViewerOf<P>,
  ) =>
  (ref: PullRequestRef): Effect.Effect<string | null, never, R> =>
    requireProject(ref).pipe(
      Effect.flatMap(viewerOf),
      Effect.orElseSucceed(() => null),
    );

/** Adds the viewer's own review state when the host reports reviewer states. */
export const withViewerReview = <P>(
  viewerOf: ViewerOf<P>,
  project: P,
  changeRequest: ProviderChangeRequestSummary | ProviderChangeRequestDetail,
  summary: PullRequestSummary,
): Effect.Effect<PullRequestSummary> => {
  const reviewers = "reviewerStates" in changeRequest ? changeRequest.reviewerStates : undefined;
  if (reviewers === undefined) return Effect.succeed(summary);
  return viewerOf(project).pipe(
    Effect.map((viewer) => {
      const viewerReview = viewerReviewOf({
        author: changeRequest.author?.login ?? null,
        viewer,
        reviewers,
      });
      return viewerReview === undefined ? summary : { ...summary, viewerReview };
    }),
  );
};
