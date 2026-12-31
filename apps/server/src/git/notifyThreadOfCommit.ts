import {
  type CommandId,
  type GitRunStackedActionResult,
  MessageId,
  type ThreadId,
} from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";

import * as ThreadManagementService from "../orchestration-v2/ThreadManagementService.ts";

type CommitNoticeResult = Pick<GitRunStackedActionResult, "branch" | "commit" | "push">;

/** Null when the action made no commit, so there is nothing to tell the agent. */
export function commitNoticeText(result: CommitNoticeResult): string | null {
  const { commit, push } = result;
  if (commit.status !== "created" || commit.commitSha === undefined) return null;
  const branch = push.branch ?? result.branch.name;
  const where = branch === undefined ? "" : ` on ${branch}`;
  const subject = commit.subject === undefined ? "" : `: "${commit.subject}"`;
  const pushed =
    push.status === "pushed"
      ? `Pushed to ${push.upstreamBranch ?? branch ?? "its upstream"}.`
      : "Not pushed.";
  return [
    `The user committed ${commit.commitSha}${where}${subject}. ${pushed}`,
    "Carry on with any follow-up work that was waiting on this commit. If there is none, reply briefly.",
  ].join("\n");
}

/**
 * Never fails: the git action already succeeded and its result is on its way to the client, so
 * a notice that cannot be sent is logged and dropped.
 */
export const notifyThreadOfCommit: <E>(input: {
  readonly threadId: ThreadId;
  readonly result: CommitNoticeResult;
  readonly commandId: Effect.Effect<CommandId, E>;
}) => Effect.Effect<void, never, ThreadManagementService.ThreadManagementService> = Effect.fn(
  "notifyThreadOfCommit",
)(
  function* <E>(input: {
    readonly threadId: ThreadId;
    readonly result: CommitNoticeResult;
    readonly commandId: Effect.Effect<CommandId, E>;
  }) {
    const text = commitNoticeText(input.result);
    if (text === null) return;
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const thread = yield* threads.getThreadShell(input.threadId);
    // Read after the commit and push, so a thread settled while they ran stays settled.
    if (thread === null || thread.settledOverride === "settled") return;
    const commandId = yield* input.commandId;
    yield* threads.sendToThread({
      projectId: thread.projectId,
      threadId: input.threadId,
      commandId,
      messageId: MessageId.make(commandId),
      text,
      attachments: [],
      // Queue so a running turn finishes first; an idle thread starts right away.
      mode: "queue",
      createdBy: "system",
      creationSource: "server",
    });
  },
  (effect, input) =>
    effect.pipe(
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.interrupt
          : Effect.logWarning("failed to notify thread of commit", { threadId: input.threadId }),
      ),
    ),
);
