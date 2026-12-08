import { CommandId, type PullRequestRef, type ThreadPullRequestLink } from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schedule from "effect/Schedule";
import type * as Scope from "effect/Scope";

import * as PullRequestService from "../pullRequest/PullRequestService.ts";
import { forkParked } from "../serverActivation.ts";
import {
  normalizeThreadPullRequestKey,
  threadPullRequestKeyOf,
  visibleThreadPullRequests,
} from "../sourceControl/threadPullRequests.ts";
import * as Orchestrator from "./Orchestrator.ts";
import * as ProjectionStore from "./ProjectionStore.ts";
import { hasReviewActivitySince } from "./pullRequestReviewWake.ts";

/** Matches the watch sweep, so a review wakes a snoozed thread about as fast as a watched one. */
const SWEEP_MINUTES = 2;
/** Pull requests read at once, inside the host's own request limit. */
const GROUP_READS = 4;

interface SnoozedTarget {
  readonly threadId: ProjectionStore.ProjectionThreadPullRequests["id"];
  readonly snoozedAt: string;
}

interface ReadGroup {
  readonly key: string;
  readonly reference: PullRequestRef;
  readonly targets: ReadonlyArray<SnoozedTarget>;
}

export class PullRequestSnoozeWakeReactor extends Context.Service<
  PullRequestSnoozeWakeReactor,
  {
    readonly start: () => Effect.Effect<void, never, Scope.Scope>;
    readonly sweep: Effect.Effect<void>;
  }
>()("t3/orchestration-v2/PullRequestSnoozeWakeReactor") {}

const referenceOf = (
  thread: ProjectionStore.ProjectionThreadPullRequests,
  link: ThreadPullRequestLink,
): PullRequestRef => ({
  projectId: thread.projectId,
  host: normalizeThreadPullRequestKey(link).host,
  repository: link.repository,
  number: link.number,
});

interface SnoozedThread {
  readonly target: SnoozedTarget;
  readonly thread: ProjectionStore.ProjectionThreadPullRequests;
  readonly openLinks: ReadonlyArray<ThreadPullRequestLink>;
}

/** Snoozed, unsettled top-level threads with the open pull requests they link. */
function snoozedThreads(
  threads: ReadonlyArray<ProjectionStore.ProjectionThreadPullRequests>,
): ReadonlyArray<SnoozedThread> {
  return threads.flatMap((thread) =>
    thread.snoozedUntil == null ||
    thread.snoozedAt == null ||
    thread.settledOverride === "settled" ||
    thread.settledAt !== null ||
    thread.lineage.relationshipToParent === "subagent"
      ? []
      : [
          {
            target: { threadId: thread.id, snoozedAt: DateTime.formatIso(thread.snoozedAt) },
            thread,
            openLinks: visibleThreadPullRequests(thread.pullRequests ?? []).filter(
              (link) => link.snapshot?.state === "open",
            ),
          },
        ],
  );
}

/** Being asked to review again needs no host read: the synced snapshot already says so. */
const isReRequested = ({ openLinks }: SnoozedThread) =>
  openLinks.some((link) => link.snapshot?.viewerReview === "re-requested");

/** Snoozed threads grouped by each open pull request they link. */
function snoozedReadGroups(snoozed: ReadonlyArray<SnoozedThread>): ReadonlyArray<ReadGroup> {
  const groups = new Map<string, ReadGroup>();
  for (const { target, thread, openLinks } of snoozed) {
    for (const link of openLinks) {
      const key = `${thread.projectId} ${threadPullRequestKeyOf(link)}`;
      const group = groups.get(key);
      groups.set(key, {
        key,
        reference: group?.reference ?? referenceOf(thread, link),
        targets: [...(group?.targets ?? []), target],
      });
    }
  }
  return [...groups.values()];
}

/** @public */
export const make = Effect.gen(function* () {
  const engine = yield* Orchestrator.OrchestratorV2;
  const projections = yield* ProjectionStore.ProjectionStoreV2;
  const pullRequests = yield* PullRequestService.PullRequestService;
  const random = yield* SecureRandom.SecureRandom;
  // A host fingerprint that has not moved since the last read holds no new remarks.
  const readRemarks = new Map<string, string>();

  const fingerprintOf = (group: ReadGroup) =>
    pullRequests
      .watchFingerprint(group.reference)
      .pipe(Effect.catchCause(() => Effect.succeed(null)));

  const unsnooze = Effect.fn("PullRequestSnoozeWakeReactor.unsnooze")(function* (
    target: SnoozedTarget,
  ) {
    const uuid = yield* random.uuidV4();
    yield* engine.dispatch({
      type: "thread.pull-request-review.unsnooze",
      commandId: CommandId.make(`server:pr-review-unsnooze:${target.threadId}:${uuid}`),
      threadId: target.threadId,
      snoozedAt: target.snoozedAt,
    });
  });

  const readGroup = Effect.fn("PullRequestSnoozeWakeReactor.readGroup")(function* (
    group: ReadGroup,
  ) {
    const fingerprint = yield* fingerprintOf(group);
    if (fingerprint !== null && readRemarks.get(group.key) === fingerprint.remarks) return;
    const activity = yield* pullRequests.activity(group.reference);
    // The author is only "me" on my own pull requests; reviewing someone else's needs the viewer.
    const ownLogin =
      (yield* pullRequests.viewerLogin(group.reference)) ?? activity.author?.login ?? null;
    yield* Effect.forEach(
      group.targets.filter((target) =>
        hasReviewActivitySince(activity, target.snoozedAt, ownLogin),
      ),
      unsnooze,
      { discard: true },
    );
    if (fingerprint !== null) readRemarks.set(group.key, fingerprint.remarks);
  });

  const sweep = Effect.gen(function* () {
    const snoozed = snoozedThreads(yield* projections.getThreadsWithPullRequests());
    const reRequested = snoozed.filter(isReRequested);
    yield* Effect.forEach(reRequested, ({ target }) => unsnooze(target), { discard: true });
    const groups = snoozedReadGroups(snoozed.filter((thread) => !reRequested.includes(thread)));
    const wanted = new Set(groups.map((group) => group.key));
    for (const key of readRemarks.keys()) if (!wanted.has(key)) readRemarks.delete(key);
    yield* Effect.forEach(
      groups,
      (group) =>
        readGroup(group).pipe(
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.interrupt
              : Effect.logWarning("snoozed pull request review read failed", {
                  pullRequest: group.key,
                  cause,
                }),
          ),
        ),
      { concurrency: GROUP_READS, discard: true },
    );
  }).pipe(
    Effect.catchCause((cause) =>
      Cause.hasInterruptsOnly(cause)
        ? Effect.interrupt
        : Effect.logWarning("snoozed pull request review sweep failed", { cause }),
    ),
    Effect.withSpan("PullRequestSnoozeWakeReactor.sweep"),
  );

  const start: PullRequestSnoozeWakeReactor["Service"]["start"] = () =>
    forkParked(
      sweep.pipe(Effect.repeat(Schedule.spaced(`${SWEEP_MINUTES} minutes`)), Effect.asVoid),
    );

  return { start, sweep } satisfies PullRequestSnoozeWakeReactor["Service"];
});

export const layer = Layer.effect(PullRequestSnoozeWakeReactor, make);
