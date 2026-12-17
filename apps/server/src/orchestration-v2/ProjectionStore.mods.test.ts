import { assert, it } from "@effect/vitest";
import {
  EventId,
  type ModelSelection,
  ProjectId,
  ProviderInstanceId,
  ThreadId,
} from "@t3tools/contracts";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ProjectionStore from "./ProjectionStore.ts";

const layerTest = Layer.mergeAll(
  ProjectionStore.layer.pipe(
    Layer.provide(NodeCrypto.layerDigest),
    Layer.provideMerge(SqlitePersistence.layerMemory),
  ),
  SqlitePersistence.layerMemory,
);
const modelSelection = {
  instanceId: ProviderInstanceId.make("codex"),
  model: "gpt-5.4",
} satisfies ModelSelection;
const providerInstanceId = modelSelection.instanceId;

it.effect("the shell index keeps a handoff child's parent", () =>
  Effect.gen(function* () {
    const store = yield* ProjectionStore.ProjectionStoreV2;
    const now = yield* DateTime.now;
    const parentThreadId = ThreadId.make("thread:planner");
    const childThreadId = ThreadId.make("thread:handed-off");
    yield* store.apply({
      id: EventId.make(`event:${childThreadId}:created`),
      type: "thread.created",
      threadId: childThreadId,
      occurredAt: now,
      payload: {
        createdBy: "agent",
        creationSource: "mcp",
        id: childThreadId,
        projectId: ProjectId.make("project:handoff"),
        title: "Handed off",
        providerInstanceId,
        modelSelection,
        runtimeMode: "full-access",
        interactionMode: "default",
        branch: null,
        worktreePath: null,
        activeProviderThreadId: null,
        lineage: { parentThreadId, relationshipToParent: "handoff", rootThreadId: childThreadId },
        forkedFrom: null,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
        settledOverride: null,
        settledAt: null,
        lastVisitedAt: null,
        deletedAt: null,
      },
    });

    const index = yield* store.listActiveShellIndex();
    assert.deepInclude(index.find((row) => row.id === childThreadId)?.lineage, {
      parentThreadId,
      relationshipToParent: "handoff",
      rootThreadId: childThreadId,
    });
  }).pipe(Effect.provide(layerTest)),
);

it.layer(layerTest)("ProjectionStoreV2", (it) => {
  it.effect.each([
    ["a worktree", "/worktrees/own", true],
    ["no worktree", null, false],
  ] as const)(
    "shows a remembered branch pull request only for a thread with %s",
    ([name, worktreePath, shown]) =>
      Effect.gen(function* () {
        const projectionStore = yield* ProjectionStore.ProjectionStoreV2;
        const now = yield* DateTime.now;
        const threadId = ThreadId.make(`thread:projection-shell-branch-pr:${name}`);
        const branchPullRequest = {
          projectId: ProjectId.make("project:projection-shell-branch-pr"),
          repository: "acme/project",
          number: 7,
          url: "https://github.com/acme/project/pull/7",
        };
        yield* projectionStore.apply({
          id: EventId.make(`event:projection-shell-branch-pr:${name}`),
          type: "thread.created",
          threadId,
          occurredAt: now,
          payload: {
            createdBy: "user",
            creationSource: "web",
            id: threadId,
            projectId: branchPullRequest.projectId,
            title: "Branch PR",
            providerInstanceId,
            modelSelection,
            runtimeMode: "full-access",
            interactionMode: "default",
            branch: "feature/checkout",
            worktreePath,
            branchPullRequest,
            activeProviderThreadId: null,
            lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: threadId },
            forkedFrom: null,
            createdAt: now,
            updatedAt: now,
            archivedAt: null,
            settledOverride: null,
            settledAt: null,
            lastVisitedAt: null,
            deletedAt: null,
          },
        });

        const sqlShell = (yield* projectionStore.getShellSnapshot()).threads.find(
          (thread) => thread.id === threadId,
        );
        const memoryShell = ProjectionStore.threadShellFromProjection(
          yield* projectionStore.getThreadProjection(threadId),
        );
        const expected = shown ? branchPullRequest : null;
        assert.deepStrictEqual(
          [sqlShell?.branchPullRequest, memoryShell.branchPullRequest],
          [expected, expected],
        );
      }),
  );
});
