import { assert, it } from "@effect/vitest";
import {
  CommandId,
  ProjectId,
  ProviderDriverKind,
  ProviderInstanceId,
  ThreadId,
} from "@t3tools/contracts";
import type * as ProviderAdapter from "@t3tools/provider-core/server/ProviderAdapter";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ProviderReplayHarness from "../../testkit/ProviderReplayHarness.ts";
import { CodexProviderCapabilities } from "./Adapters/CodexAdapterSupport.ts";
import * as EffectOutbox from "./EffectOutbox.ts";
import * as Orchestrator from "./Orchestrator.ts";
import * as ProjectionStore from "./ProjectionStore.ts";
import * as ProviderAdapterRegistry from "./ProviderAdapterRegistry.ts";

const instanceId = ProviderInstanceId.make("codex");
const modelSelection = { instanceId, model: "gpt-5.1-codex" };
const adapter = {
  instanceId,
  driver: ProviderDriverKind.make("codex"),
  getCapabilities: () => Effect.succeed(CodexProviderCapabilities),
  planSelectionTransition: () => Effect.succeed({ type: "apply_on_next_turn" as const }),
  openSession: () => Effect.die("No provider process needed for metadata controls"),
} as ProviderAdapter.ProviderAdapter["Service"];
const layerDatabase = SqlitePersistence.layerMemory;
const layerTest = Layer.mergeAll(
  layerDatabase,
  ProjectionStore.layer.pipe(Layer.provide(NodeCrypto.layerDigest), Layer.provide(layerDatabase)),
  EffectOutbox.layer.pipe(Layer.provide(layerDatabase)),
  ProviderReplayHarness.layerWithRegistry(
    { name: "control-reads" },
    ProviderAdapterRegistry.layerFromAdapters([adapter]),
    { databaseLayer: layerDatabase, runEffectWorker: false },
  ),
);

it.effect("a pull request review ends only the snooze it was read for", () =>
  Effect.gen(function* () {
    const orchestrator = yield* Orchestrator.OrchestratorV2;
    const projections = yield* ProjectionStore.ProjectionStoreV2;
    const threadId = ThreadId.make("thread:review-unsnooze");
    yield* orchestrator.dispatch({
      type: "thread.create",
      commandId: CommandId.make("create-review-unsnooze"),
      threadId,
      projectId: ProjectId.make("project:review-unsnooze"),
      title: "Waiting on review",
      modelSelection,
      runtimeMode: "full-access",
      interactionMode: "default",
      branch: null,
      worktreePath: null,
      createdBy: "user",
      creationSource: "web",
    });
    yield* orchestrator.dispatch({
      type: "thread.snooze",
      commandId: CommandId.make("snooze-review-unsnooze"),
      threadId,
      snoozedUntil: "2099-07-25T09:00:00.000Z",
    });
    const snoozed = yield* projections.getThread(threadId);
    if (snoozed.snoozedAt == null) return assert.fail("the thread was not snoozed");
    const snoozedAt = DateTime.formatIso(snoozed.snoozedAt);

    yield* orchestrator.dispatch({
      type: "thread.pull-request-review.unsnooze",
      commandId: CommandId.make("review-unsnooze-stale"),
      threadId,
      snoozedAt: "2000-01-01T00:00:00.000Z",
    });
    assert.isNotNull((yield* projections.getThread(threadId)).snoozedUntil);

    yield* orchestrator.dispatch({
      type: "thread.pull-request-review.unsnooze",
      commandId: CommandId.make("review-unsnooze-current"),
      threadId,
      snoozedAt,
    });
    const woken = yield* projections.getThread(threadId);
    assert.isNull(woken.snoozedUntil);
    assert.isNull(woken.snoozedAt);
    assert.isNotNull(woken.lastSnoozeWakeAt);
  }).pipe(Effect.provide(layerTest)),
);
