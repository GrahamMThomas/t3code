import type { OrchestrationV2Command, ThreadTag } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import {
  allocateCommandId,
  dispatch,
  type CommandMetadata,
  type ThreadCommandInput,
} from "../commands.ts";

export interface SetThreadTagInput extends ThreadCommandInput {
  readonly tag: ThreadTag;
  readonly tagged: boolean;
}

export const setThreadTag = Effect.fn("EnvironmentCommands.setThreadTag")(function* (
  input: SetThreadTagInput,
) {
  return yield* dispatch({
    type: "thread.tag.set",
    commandId: yield* allocateCommandId(input),
    threadId: input.threadId,
    tag: input.tag,
    tagged: input.tagged,
  });
});

export type LinkThreadTicketInput = Omit<
  Extract<OrchestrationV2Command, { type: "thread.ticket.link" }>,
  "type" | "commandId"
> &
  CommandMetadata;
export type UnlinkThreadTicketInput = Omit<
  Extract<OrchestrationV2Command, { type: "thread.ticket.unlink" }>,
  "type" | "commandId"
> &
  CommandMetadata;
export const linkThreadTicket = Effect.fn("EnvironmentCommands.linkThreadTicket")(function* (
  input: LinkThreadTicketInput,
) {
  return yield* dispatch({
    ...input,
    type: "thread.ticket.link",
    commandId: yield* allocateCommandId(input),
  });
});
export const unlinkThreadTicket = Effect.fn("EnvironmentCommands.unlinkThreadTicket")(function* (
  input: UnlinkThreadTicketInput,
) {
  return yield* dispatch({
    ...input,
    type: "thread.ticket.unlink",
    commandId: yield* allocateCommandId(input),
  });
});
