import {
  type OrchestrationV2ServerCommand,
  type PullRequestActivity,
  ProjectId,
  ThreadId,
  type ThreadPullRequestLink,
} from "@t3tools/contracts";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { assert, describe, it } from "@effect/vitest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import { pullRequestServiceTestLayer } from "../../testkit/PullRequestFixtures.ts";
import * as ProviderReplayHarness from "../../testkit/ProviderReplayHarness.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as Orchestrator from "./Orchestrator.ts";
import * as ProjectionStore from "./ProjectionStore.ts";
import * as ProviderAdapterRegistry from "./ProviderAdapterRegistry.ts";
import * as PullRequestSnoozeWakeReactor from "./PullRequestSnoozeWakeReactor.ts";

const actor = (login: string) => ({ login, name: null, avatarUrl: null });

const SNOOZED_AT = "2026-12-03T12:00:00.000Z";
const REVIEWED_AT = "2026-12-03T12:30:00.000Z";

const link = (
  state: "open" | "merged",
  viewerReview?: "requested" | "re-requested",
): ThreadPullRequestLink => ({
  host: "github.com",
  repository: "owner/repository",
  number: 7,
  url: "https://github.com/owner/repository/pull/7",
  source: "manual",
  linkedAt: "2026-12-01T00:00:00.000Z",
  snapshot: {
    state,
    title: "Pull request",
    headBranch: "feature",
    baseBranch: "main",
    isDraft: false,
    updatedAt: REVIEWED_AT,
    syncedAt: REVIEWED_AT,
    ...(viewerReview === undefined ? {} : { viewerReview }),
  },
  stack: null,
});

const thread = (
  id: string,
  options: {
    readonly snoozed: boolean;
    readonly state?: "open" | "merged";
    readonly viewerReview?: "requested" | "re-requested";
  },
): ProjectionStore.ProjectionThreadPullRequests => ({
  id: ThreadId.make(id),
  projectId: ProjectId.make("project:snooze-wake"),
  lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: ThreadId.make(id) },
  settledOverride: null,
  settledAt: null,
  snoozedUntil: options.snoozed ? DateTime.makeUnsafe("2099-01-01T00:00:00.000Z") : null,
  snoozedAt: options.snoozed ? DateTime.makeUnsafe(SNOOZED_AT) : null,
  pullRequests: [link(options.state ?? "open", options.viewerReview)],
});

const activityBy = (author: string, commenter: string): PullRequestActivity => ({
  author: actor(author),
  comments: [
    {
      id: "review-1",
      kind: "review",
      author: actor(commenter),
      body: "A question about this",
      createdAt: REVIEWED_AT,
      url: null,
      path: null,
      reviewState: "COMMENTED",
    },
  ],
  commentCount: 1,
  commentsTruncated: false,
  reviewThreads: [],
  commits: [],
});

const makeHarness = Effect.fn("makeSnoozeWakeHarness")(function* (
  threads: ReadonlyArray<ProjectionStore.ProjectionThreadPullRequests>,
  options: { readonly activity?: PullRequestActivity; readonly viewer?: string | null } = {},
) {
  const dispatched = yield* Ref.make<ReadonlyArray<OrchestrationV2ServerCommand>>([]);
  const activityReads = yield* Ref.make(0);
  const activity = options.activity ?? activityBy("graham", "reviewer");
  const baseRuntime = ProviderReplayHarness.layerWithRegistry(
    { name: "pull-request-snooze-wake-reactor" },
    ProviderAdapterRegistry.layerFromAdapters([]),
  ).pipe(Layer.provide(NodeCrypto.layerDigest), Layer.provide(SqlitePersistence.layerMemory));
  const seededProjections = Layer.effect(
    ProjectionStore.ProjectionStoreV2,
    Effect.map(ProjectionStore.ProjectionStoreV2, (projections) =>
      ProjectionStore.ProjectionStoreV2.of({
        ...projections,
        getThreadsWithPullRequests: () => Effect.succeed(threads),
      }),
    ),
  ).pipe(Layer.provide(baseRuntime));
  const recordingOrchestrator = Layer.effect(
    Orchestrator.OrchestratorV2,
    Effect.map(Orchestrator.OrchestratorV2, (orchestrator) =>
      Orchestrator.OrchestratorV2.of({
        ...orchestrator,
        dispatch: (command) =>
          Ref.update(dispatched, (all) => [...all, command]).pipe(
            Effect.as({ sequence: 1, storedEvents: [] }),
          ),
      }),
    ),
  ).pipe(Layer.provide(baseRuntime));
  const dependencies = Layer.mergeAll(
    pullRequestServiceTestLayer({
      watchFingerprint: () => Effect.succeed({ status: "s", remarks: "r1" }),
      activity: () => Ref.update(activityReads, (count) => count + 1).pipe(Effect.as(activity)),
      viewerLogin: () => Effect.succeed(options.viewer === undefined ? "graham" : options.viewer),
    }),
    seededProjections,
    recordingOrchestrator,
    Layer.succeed(
      SecureRandom.SecureRandom,
      SecureRandom.make((size) => new Uint8Array(size).fill(1)),
    ),
  );
  return {
    dispatched,
    activityReads,
    layer: PullRequestSnoozeWakeReactor.layer.pipe(Layer.provide(dependencies)),
  };
});

describe("PullRequestSnoozeWakeReactor", () => {
  it.effect("wakes a snoozed thread whose open pull request got a review", () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness([
        thread("thread:snoozed", { snoozed: true }),
        thread("thread:awake", { snoozed: false }),
        thread("thread:merged", { snoozed: true, state: "merged" }),
      ]);
      yield* Effect.gen(function* () {
        const reactor = yield* PullRequestSnoozeWakeReactor.PullRequestSnoozeWakeReactor;
        yield* reactor.sweep;
      }).pipe(Effect.provide(harness.layer));
      const commands = yield* Ref.get(harness.dispatched);
      assert.deepStrictEqual(
        commands.map((command) =>
          command.type === "thread.pull-request-review.unsnooze"
            ? { threadId: command.threadId, snoozedAt: command.snoozedAt }
            : command.type,
        ),
        [{ threadId: ThreadId.make("thread:snoozed"), snoozedAt: SNOOZED_AT }],
      );
    }),
  );

  it.effect("skips the activity read while the host fingerprint has not moved", () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness([thread("thread:snoozed", { snoozed: true })]);
      yield* Effect.gen(function* () {
        const reactor = yield* PullRequestSnoozeWakeReactor.PullRequestSnoozeWakeReactor;
        yield* reactor.sweep;
        yield* reactor.sweep;
      }).pipe(Effect.provide(harness.layer));
      assert.strictEqual(yield* Ref.get(harness.activityReads), 1);
    }),
  );

  const wokenBy = (options: {
    readonly author: string;
    readonly commenter: string;
    readonly viewer: string | null;
  }) =>
    Effect.gen(function* () {
      const harness = yield* makeHarness([thread("thread:snoozed", { snoozed: true })], {
        activity: activityBy(options.author, options.commenter),
        viewer: options.viewer,
      });
      yield* Effect.gen(function* () {
        const reactor = yield* PullRequestSnoozeWakeReactor.PullRequestSnoozeWakeReactor;
        yield* reactor.sweep;
      }).pipe(Effect.provide(harness.layer));
      return (yield* Ref.get(harness.dispatched)).length > 0;
    });

  it.effect("ignores the viewer's own remarks on someone else's pull request", () =>
    Effect.gen(function* () {
      assert.isFalse(yield* wokenBy({ author: "teammate", commenter: "graham", viewer: "graham" }));
      assert.isTrue(
        yield* wokenBy({ author: "teammate", commenter: "teammate", viewer: "graham" }),
      );
    }),
  );

  it.effect("wakes a thread whose review was re-requested without reading activity", () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness(
        [
          thread("thread:again", { snoozed: true, viewerReview: "re-requested" }),
          thread("thread:first", { snoozed: true, viewerReview: "requested" }),
        ],
        { activity: activityBy("teammate", "graham") },
      );
      yield* Effect.gen(function* () {
        const reactor = yield* PullRequestSnoozeWakeReactor.PullRequestSnoozeWakeReactor;
        yield* reactor.sweep;
      }).pipe(Effect.provide(harness.layer));
      const commands = yield* Ref.get(harness.dispatched);
      assert.deepStrictEqual(
        commands.map((command) =>
          command.type === "thread.pull-request-review.unsnooze" ? command.threadId : command.type,
        ),
        [ThreadId.make("thread:again")],
      );
    }),
  );

  it.effect("falls back to the author when the viewer cannot be resolved", () =>
    Effect.gen(function* () {
      assert.isFalse(yield* wokenBy({ author: "graham", commenter: "graham", viewer: null }));
    }),
  );
});
