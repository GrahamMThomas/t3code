import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import { Argument, Command, Flag } from "effect/cli";
import { OrchestrationV2DispatchCommandResult } from "@t3tools/contracts";

import { projectLocationFlags } from "../cli/config.ts";
import { decodeThreadId, reportThreadErrors, withThreadTools } from "../cli/thread.ts";

/**
 * `t3 thread tag <thread> <tag> [--remove]`: label a thread from outside T3, as harbord
 * does to record why it woke a thread.
 */
export const threadTagCommand = Command.make("tag", {
  ...projectLocationFlags,
  thread: Argument.String("thread").pipe(Argument.withDescription("Thread id.")),
  tag: Argument.String("tag").pipe(Argument.withDescription("Tag, one line.")),
  remove: Flag.Boolean("remove").pipe(
    Flag.withDescription("Remove the tag instead."),
    Flag.withDefault(false),
  ),
}).pipe(
  Command.withDescription("Add or remove a thread tag."),
  Command.withHandler((flags) =>
    Effect.gen(function* () {
      const threadId = yield* decodeThreadId(flags.thread);
      yield* withThreadTools(
        { ...flags, json: false },
        Effect.fn("cli.thread.tag")(function* (tools) {
          yield* tools.call(
            "t3_thread_tag",
            { threadId, tag: flags.tag.trim(), tagged: !flags.remove },
            OrchestrationV2DispatchCommandResult,
          );
          yield* Console.log(flags.remove ? "Untagged." : "Tagged.");
        }),
      );
    }).pipe(reportThreadErrors),
  ),
);
