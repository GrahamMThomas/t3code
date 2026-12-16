import { msg, useMessages } from "gt-react";
import {
  CircleCheckIcon,
  CircleXIcon,
  FilePenLineIcon,
  type LucideIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  RocketIcon,
} from "lucide-react";

import { PullRequestGlyph } from "~/components/pullRequest/pullRequestIcons";
import { cn } from "~/lib/utils";

import type { WakeKind, WakeReason } from "./wakeReason";

const WAKE_KIND_STYLE: Record<WakeKind, { readonly icon: LucideIcon; readonly className: string }> =
  {
    fire: { icon: RocketIcon, className: "text-amber-600 dark:text-amber-400" },
    integrate: { icon: PullRequestGlyph.merged, className: "text-amber-600 dark:text-amber-400" },
    ci: { icon: CircleXIcon, className: "text-red-600 dark:text-red-400" },
    conflict: {
      icon: PullRequestGlyph.conflicting,
      className: "text-orange-600 dark:text-orange-400",
    },
    changes: { icon: FilePenLineIcon, className: "text-amber-600 dark:text-amber-400" },
    review: { icon: MessageSquareTextIcon, className: "text-sky-600 dark:text-sky-400" },
    comment: { icon: MessageCircleIcon, className: "text-violet-600 dark:text-violet-400" },
    approved: { icon: CircleCheckIcon, className: "text-emerald-600 dark:text-emerald-400" },
  };

const WAKE_KIND_LABEL: Record<Exclude<WakeKind, "fire">, string> = {
  integrate: msg("Integrate", { $context: "thread status: every handed-off thread settled" }),
  ci: msg("CI failed"),
  conflict: msg("Conflict", { $context: "thread status: pull request has merge conflicts" }),
  changes: msg("Changes requested"),
  review: msg("Reviewed", { $context: "thread status: pull request got a review" }),
  comment: msg("Comment", { $context: "thread status: pull request got a comment" }),
  approved: msg("Approved", { $context: "thread status: pull request approved" }),
};

function wakeReasonMessage(reason: WakeReason): string {
  return reason.kind === "fire"
    ? msg("Fire {ticket}", {
        $context: "thread status: a ticket is ready to hand off",
        ticket: reason.ticket,
      })
    : WAKE_KIND_LABEL[reason.kind];
}

/** Why harbord woke the thread, shown in the row's status slot; extra reasons collapse to "+N". */
export function ThreadWakeReasonLabel(props: {
  readonly reason: WakeReason;
  readonly iconClassName: string;
  readonly className?: string;
}) {
  const m = useMessages();
  const style = WAKE_KIND_STYLE[props.reason.kind];
  const Icon = style.icon;
  return (
    <span
      className={cn("inline-flex items-center gap-1 font-medium", style.className, props.className)}
    >
      <Icon aria-hidden className={cn("shrink-0", props.iconClassName)} />
      {m(wakeReasonMessage(props.reason))}
      {props.reason.more > 0 ? (
        <span className="text-muted-foreground">+{props.reason.more}</span>
      ) : null}
    </span>
  );
}

export function useWakeReasonLabel(): (reason: WakeReason) => string {
  const m = useMessages();
  return (reason) => m(wakeReasonMessage(reason));
}
