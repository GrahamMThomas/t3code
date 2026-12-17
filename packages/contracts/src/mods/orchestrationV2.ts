import * as Schema from "effect/Schema";

import { CommandId, IsoDateTime, ThreadId, TrimmedNonEmptyString } from "../baseSchemas.ts";
import { StoredThreadTickets, ThreadTicketLinkSource, ThreadTicketRef } from "../threadTickets.ts";

/** A handoff is a separate top-level thread another thread launched; it stays listed. */
export const OrchestrationV2ThreadRelationship = Schema.Literals(["fork", "subagent", "handoff"]);
export type OrchestrationV2ThreadRelationship = typeof OrchestrationV2ThreadRelationship.Type;

/** Fork fields of the app thread, its shell, and the shell patch. */
export const ForkThreadFields = Schema.Struct({
  /** Root of the checkout of the thread's repo its agent's shell is in; absent before Claude reports one. */
  workingCheckoutPath: Schema.optional(Schema.NullOr(TrimmedNonEmptyString)),
  /** Absent on threads written before ticket links existed; read as empty. */
  tickets: Schema.optional(StoredThreadTickets),
});

/** Fork events whose payload is the whole app thread. */
export const forkThreadEventTypes = [
  "thread.tickets-updated",
  "thread.working-checkout-updated",
] as const;

export const ForkThreadCreateFields = Schema.Struct({
  /** The thread that handed this one off; stored as a listed `handoff` lineage parent. */
  handoffParentThreadId: Schema.optional(ThreadId),
});

export const forkThreadCommands = [
  Schema.Struct({
    type: Schema.Literal("thread.ticket.link"),
    commandId: CommandId,
    threadId: ThreadId,
    ticket: ThreadTicketRef,
    source: ThreadTicketLinkSource,
  }),
  Schema.Struct({
    type: Schema.Literal("thread.ticket.unlink"),
    commandId: CommandId,
    threadId: ThreadId,
    ticket: ThreadTicketRef,
  }),
] as const;

export const forkInternalThreadCommands = [
  /** Ends the snooze that began at `snoozedAt`, after its pull request drew a review or comment. */
  Schema.Struct({
    type: Schema.Literal("thread.pull-request-review.unsnooze"),
    commandId: CommandId,
    threadId: ThreadId,
    snoozedAt: IsoDateTime,
  }),
] as const;
