import {
  threadTicketKeysEqual,
  type OrchestrationV2AppThread,
  type OrchestrationV2ServerCommand,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";

type ThreadTicketCommand = Extract<
  OrchestrationV2ServerCommand,
  { readonly type: "thread.ticket.link" | "thread.ticket.unlink" }
>;

/** The thread after a ticket link or unlink; the same thread when nothing changes. */
export const applyThreadTicketCommand = (
  thread: OrchestrationV2AppThread,
  command: ThreadTicketCommand,
  now: DateTime.Utc,
): OrchestrationV2AppThread => {
  const current = thread.tickets ?? [];
  const linked = current.some((link) => threadTicketKeysEqual(link, command.ticket));
  switch (command.type) {
    case "thread.ticket.link":
      if (linked) return thread;
      return {
        ...thread,
        tickets: [
          ...current,
          { ...command.ticket, source: command.source, linkedAt: DateTime.formatIso(now) },
        ],
      };
    case "thread.ticket.unlink":
      if (!linked) return thread;
      return {
        ...thread,
        tickets: current.filter((link) => !threadTicketKeysEqual(link, command.ticket)),
      };
  }
};

/**
 * The thread woken by pull request news, or null when the snooze that drew it is gone.
 * A snooze set again while the host was read waits for news after it, not before.
 */
export const unsnoozedByPullRequestReview = (
  thread: OrchestrationV2AppThread,
  snoozedAt: string,
  now: DateTime.Utc,
): OrchestrationV2AppThread | null => {
  if (
    thread.snoozedUntil == null ||
    thread.snoozedAt == null ||
    DateTime.formatIso(thread.snoozedAt) !== snoozedAt ||
    thread.archivedAt !== null
  ) {
    return null;
  }
  return { ...thread, snoozedUntil: null, snoozedAt: null, lastSnoozeWakeAt: now, updatedAt: now };
};
