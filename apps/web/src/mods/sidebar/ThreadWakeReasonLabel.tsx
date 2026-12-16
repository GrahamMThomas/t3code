import { msg, useMessages } from "gt-react";
import {
  CircleCheckIcon,
  CircleXIcon,
  FilePenLineIcon,
  type LucideIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
} from "lucide-react";

import { PullRequestGlyph } from "~/components/pullRequest/pullRequestIcons";
import { cn } from "~/lib/utils";

import type { WakeKind, WakeReason } from "./wakeReason";

const WAKE_KIND_DISPLAY: Record<
  WakeKind,
  { readonly label: string; readonly icon: LucideIcon; readonly className: string }
> = {
  ci: {
    label: msg("CI failed"),
    icon: CircleXIcon,
    className: "text-red-600 dark:text-red-400",
  },
  conflict: {
    label: msg("Conflict", { $context: "thread status: pull request has merge conflicts" }),
    icon: PullRequestGlyph.conflicting,
    className: "text-orange-600 dark:text-orange-400",
  },
  changes: {
    label: msg("Changes requested"),
    icon: FilePenLineIcon,
    className: "text-amber-600 dark:text-amber-400",
  },
  review: {
    label: msg("Reviewed", { $context: "thread status: pull request got a review" }),
    icon: MessageSquareTextIcon,
    className: "text-sky-600 dark:text-sky-400",
  },
  comment: {
    label: msg("Comment", { $context: "thread status: pull request got a comment" }),
    icon: MessageCircleIcon,
    className: "text-violet-600 dark:text-violet-400",
  },
  approved: {
    label: msg("Approved", { $context: "thread status: pull request approved" }),
    icon: CircleCheckIcon,
    className: "text-emerald-600 dark:text-emerald-400",
  },
};

/** Why harbord woke the thread, shown in the row's status slot; extra reasons collapse to "+N". */
export function ThreadWakeReasonLabel(props: {
  readonly reason: WakeReason;
  readonly iconClassName: string;
  readonly className?: string;
}) {
  const m = useMessages();
  const display = WAKE_KIND_DISPLAY[props.reason.kind];
  const Icon = display.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium",
        display.className,
        props.className,
      )}
    >
      <Icon aria-hidden className={cn("shrink-0", props.iconClassName)} />
      {m(display.label)}
      {props.reason.more > 0 ? (
        <span className="text-muted-foreground">+{props.reason.more}</span>
      ) : null}
    </span>
  );
}

export function useWakeReasonLabel(): (reason: WakeReason) => string {
  const m = useMessages();
  return (reason) => m(WAKE_KIND_DISPLAY[reason.kind].label);
}
