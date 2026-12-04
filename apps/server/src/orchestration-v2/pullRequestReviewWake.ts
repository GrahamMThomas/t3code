import type { PullRequestActivity, PullRequestComment } from "@t3tools/contracts";

import { isReviewAcknowledgement } from "./pullRequestWatch.ts";

type Remark = Pick<PullRequestComment, "author" | "body" | "createdAt" | "editedAt">;

/**
 * Whether someone other than `ownLogin` reviewed or commented after `since`, counting
 * comment-only reviews and line comments. Reply pages a review thread did not list are unread.
 */
export function hasReviewActivitySince(
  activity: Pick<PullRequestActivity, "comments" | "reviewThreads">,
  since: string,
  ownLogin: string | null,
): boolean {
  const sinceMs = Date.parse(since);
  const own = ownLogin?.toLowerCase() ?? null;
  const remarks: ReadonlyArray<Remark> = [
    ...activity.comments,
    ...activity.reviewThreads.flatMap((thread) => thread.comments),
  ];
  return remarks.some(
    (remark) =>
      Date.parse(remark.editedAt ?? remark.createdAt) > sinceMs &&
      remark.author !== null &&
      remark.author.login.toLowerCase() !== own &&
      !isReviewAcknowledgement(remark),
  );
}
