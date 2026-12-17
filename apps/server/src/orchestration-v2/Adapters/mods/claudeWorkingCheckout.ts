import type { HookCallback } from "@anthropic-ai/claude-agent-sdk";
import type { ThreadId } from "@t3tools/contracts";
import type * as ProviderAdapter from "@t3tools/provider-core/server/ProviderAdapter";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { resolveWorkingCheckout } from "../../../vcs/checkoutRoots.ts";
import { CLAUDE_PROVIDER } from "../ClaudeAdapterSupport.ts";

/**
 * Reports the checkout of the thread's repository its Claude shell is in: once at session init
 * and again on each `CwdChanged` hook.
 */
export const makeClaudeWorkingCheckoutHooks = (input: {
  readonly launchCwd: string | null;
  readonly threadId: ThreadId;
  readonly fileSystem: FileSystem.FileSystem;
  readonly path: Path.Path;
  readonly emitProviderEvent: (event: ProviderAdapter.ProviderAdapterEvent) => Effect.Effect<void>;
  readonly runPromise: <A, E>(effect: Effect.Effect<A, E>) => Promise<A>;
}) => {
  const { launchCwd } = input;
  const reportWorkingCheckout = (cwd: string): Effect.Effect<void> =>
    launchCwd === null
      ? Effect.void
      : resolveWorkingCheckout({ cwd, launchCwd }).pipe(
          Effect.provideService(FileSystem.FileSystem, input.fileSystem),
          Effect.provideService(Path.Path, input.path),
          Effect.flatMap((workingCheckoutPath) =>
            workingCheckoutPath === null
              ? Effect.void
              : input.emitProviderEvent({
                  type: "thread_working_checkout.updated",
                  driver: CLAUDE_PROVIDER,
                  threadId: input.threadId,
                  workingCheckoutPath,
                }),
          ),
        );
  const onCwdChanged: HookCallback = (hookInput) =>
    hookInput.hook_event_name === "CwdChanged"
      ? input.runPromise(reportWorkingCheckout(hookInput.new_cwd).pipe(Effect.as({})))
      : Promise.resolve({});
  return { reportWorkingCheckout, onCwdChanged };
};
