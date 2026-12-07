import {
  CommandId,
  type OrchestrationV2AppThread,
  type OrchestrationV2DomainEvent,
  type OrchestrationV2Run,
  type OrchestrationV2ServerCommand,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import { forkParked } from "../serverActivation.ts";
import * as Orchestrator from "./Orchestrator.ts";

export class ThreadTitleRefreshReactor extends Context.Service<
  ThreadTitleRefreshReactor,
  {
    readonly start: () => Effect.Effect<void, never, Scope.Scope>;
    readonly handle: (event: OrchestrationV2DomainEvent) => Effect.Effect<void>;
  }
>()("t3/orchestration-v2/ThreadTitleRefreshReactor") {}

type RegenerateTitleCommand = Extract<
  OrchestrationV2ServerCommand,
  { readonly type: "thread.metadata.update" }
>;

/**
 * The first title sees only the opening message, so the first finished reply re-titles the
 * thread from the whole conversation once. A title the user chose is never replaced.
 */
export function titleRefreshCommand(
  run: OrchestrationV2Run,
  thread: OrchestrationV2AppThread,
): RegenerateTitleCommand | null {
  if (run.status !== "completed" || run.ordinal !== 1) return null;
  if (thread.titleRenamed === true || thread.archivedAt !== null) return null;
  return {
    type: "thread.metadata.update",
    commandId: CommandId.make(`server:title-refresh:${run.id}`),
    threadId: thread.id,
    regenerateTitle: true,
  };
}

const make = Effect.gen(function* () {
  const engine = yield* Orchestrator.OrchestratorV2;

  const handle: ThreadTitleRefreshReactor["Service"]["handle"] = Effect.fnUntraced(
    function* (event) {
      if (event.type !== "run.updated") return;
      const run = event.payload;
      if (run.status !== "completed" || run.ordinal !== 1) return;
      const { thread } = yield* engine.getThreadRecords(run.threadId, []);
      const command = titleRefreshCommand(run, thread);
      if (command === null) return;
      yield* engine.dispatch(command);
    },
    (effect, event) =>
      effect.pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("refreshing a thread title after its first reply failed", {
            threadId: event.threadId,
            cause,
          }),
        ),
      ),
  );

  const start: ThreadTitleRefreshReactor["Service"]["start"] = () =>
    forkParked(
      Stream.runForEach(engine.streamDomainEvents, handle).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("thread title refresh event stream failed", { cause }),
        ),
      ),
    );

  return { start, handle } satisfies ThreadTitleRefreshReactor["Service"];
});

export const layer = Layer.effect(ThreadTitleRefreshReactor, make);
