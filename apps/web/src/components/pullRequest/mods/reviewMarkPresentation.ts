import type { PullRequestReviewMark } from "@t3tools/client-runtime/thread-pull-requests";
import { msg } from "gt-react";
import { UserRoundPenIcon, UserRoundPlusIcon } from "lucide-react";

type ReviewRequestMark = Extract<PullRequestReviewMark, "review-requested" | "re-review-requested">;

export function isReviewRequestMark(mark: PullRequestReviewMark): mark is ReviewRequestMark {
  return mark === "review-requested" || mark === "re-review-requested";
}

export function reviewRequestPresentation(mark: ReviewRequestMark) {
  switch (mark) {
    case "review-requested":
      return {
        Icon: UserRoundPenIcon,
        label: msg("Your review requested"),
        toneClassName: "text-amber-600/90 dark:text-amber-400/80",
      };
    case "re-review-requested":
      return {
        Icon: UserRoundPlusIcon,
        label: msg("Your review requested again"),
        toneClassName: "text-amber-600/90 dark:text-amber-400/80",
      };
  }
}
