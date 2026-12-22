import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { Argument, Command, Flag } from "effect/cli";
import { OrchestrationV2DispatchCommandResult } from "@t3tools/contracts";

import { projectLocationFlags } from "../cli/config.ts";
import {
  decodeThreadId,
  reportThreadErrors,
  ThreadUsageError,
  withThreadTools,
} from "../cli/thread.ts";
import { parseSnoozeUntil } from "./threadSnoozeUntil.ts";

/**
 * `t3 thread snooze <thread> --until <ISO time>`: snooze a thread from outside T3, as harbord
 * does to put a handoff parent back to sleep while its children still work.
 */
export const threadSnoozeCommand = Command.make("snooze", {
  ...projectLocationFlags,
  thread: Argument.String("thread").pipe(Argument.withDescription("Thread id.")),
  until: Flag.String("until").pipe(
    Flag.withDescription("Wake time, ISO 8601 with a zone, in the future."),
  ),
}).pipe(
  Command.withDescription("Snooze a thread until a time."),
  Command.withHandler((flags) =>
    Effect.gen(function* () {
      const threadId = yield* decodeThreadId(flags.thread);
      const until = parseSnoozeUntil(flags.until, yield* DateTime.now);
      if (!until.ok) return yield* new ThreadUsageError({ detail: until.detail });
      yield* withThreadTools(
        { ...flags, json: false },
        Effect.fn("cli.thread.snooze")(function* (tools) {
          yield* tools.call(
            "t3_thread_organize",
            { threadId, action: "snooze", snoozedUntil: until.iso },
            OrchestrationV2DispatchCommandResult,
          );
          yield* Console.log(`Snoozed until ${until.iso}.`);
        }),
      );
    }).pipe(reportThreadErrors),
  ),
);
