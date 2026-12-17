import { assert, describe, it } from "@effect/vitest";
import {
  CommandId,
  MessageId,
  ProjectId,
  ProviderInstanceId,
  RunId,
  ThreadId,
  type OrchestrationV2AppThread,
  type OrchestrationV2Run,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";

import { titleRefreshCommand } from "./ThreadTitleRefreshReactor.ts";

const now = DateTime.makeUnsafe("2026-12-07T12:00:00.000Z");
const threadId = ThreadId.make("thread:title-refresh");
const instanceId = ProviderInstanceId.make("codex");

const thread: OrchestrationV2AppThread = {
  id: threadId,
  projectId: ProjectId.make("project:title-refresh"),
  title: "Vague opener",
  providerInstanceId: instanceId,
  modelSelection: { instanceId, model: "test" },
  runtimeMode: "full-access",
  interactionMode: "default",
  branch: null,
  worktreePath: null,
  activeProviderThreadId: null,
  lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: threadId },
  forkedFrom: null,
  createdBy: "user",
  creationSource: "web",
  createdAt: now,
  updatedAt: now,
  archivedAt: null,
  settledOverride: null,
  settledAt: null,
  lastVisitedAt: null,
  deletedAt: null,
};

const run: OrchestrationV2Run = {
  id: RunId.make("run:title-refresh"),
  threadId,
  ordinal: 1,
  providerInstanceId: instanceId,
  modelSelection: thread.modelSelection,
  providerThreadId: null,
  userMessageId: MessageId.make("message:title-refresh"),
  rootNodeId: null,
  activeAttemptId: null,
  status: "completed",
  requestedAt: now,
  startedAt: now,
  completedAt: now,
  checkpointId: null,
  contextHandoffId: null,
};

describe("titleRefreshCommand", () => {
  it("regenerates the title once the first run completes", () => {
    assert.deepStrictEqual(titleRefreshCommand(run, thread), {
      type: "thread.metadata.update",
      commandId: CommandId.make("server:title-refresh:run:title-refresh"),
      threadId,
      regenerateTitle: true,
    });
  });

  it("leaves later runs alone", () => {
    assert.isNull(titleRefreshCommand({ ...run, ordinal: 2 }, thread));
  });

  it("waits for the first run to complete", () => {
    for (const status of ["running", "interrupted", "failed"] as const) {
      assert.isNull(titleRefreshCommand({ ...run, status }, thread));
    }
  });

  it("keeps a title the user chose", () => {
    assert.isNull(titleRefreshCommand(run, { ...thread, titleRenamed: true }));
  });

  it("skips archived threads", () => {
    assert.isNull(titleRefreshCommand(run, { ...thread, archivedAt: now }));
  });
});
