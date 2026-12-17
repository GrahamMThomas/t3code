import {
  type OrchestrationV2ShellStreamItem,
  type OrchestrationV2ThreadShell,
  BeadsTicketId,
  IsoDateTime,
  ProjectId,
  ProviderInstanceId,
  ThreadId,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import {
  initialThreadWatchState,
  nextThreadWatchLines,
  type ThreadWatchLine,
  type ThreadWatchState,
} from "./threadWatchLines.ts";

const NOW_MS = Date.parse("2026-06-10T12:00:00.000Z");
const at = (offsetMs: number) => DateTime.makeUnsafe(NOW_MS + offsetMs);
const PROJECT = ProjectId.make("project-1");
const OTHER_PROJECT = ProjectId.make("project-2");

function shell(overrides: Partial<OrchestrationV2ThreadShell> = {}): OrchestrationV2ThreadShell {
  const id = overrides.id ?? ThreadId.make("thread-1");
  return {
    id,
    projectId: PROJECT,
    title: "Thread",
    providerInstanceId: ProviderInstanceId.make("codex"),
    modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5.4" },
    runtimeMode: "full-access",
    interactionMode: "default",
    worktreePath: null,
    activeProviderThreadId: null,
    lineage: { rootThreadId: id, parentThreadId: null, relationshipToParent: null },
    forkedFrom: null,
    createdBy: "user",
    creationSource: "web",
    activeRunId: null,
    latestVisibleMessage: null,
    hasActionableProposedPlan: false,
    itemCount: 0,
    visibleItemCount: 0,
    lastVisitedAt: null,
    deletedAt: null,
    branch: null,
    linkedPullRequest: null,
    status: "running",
    activityRunStatus: null,
    pendingRuntimeRequest: null,
    pendingBackgroundTasks: [],
    latestRunId: null,
    latestRunRequestedAt: null,
    latestRunStartedAt: null,
    latestRunCompletedAt: null,
    latestUserMessageAt: null,
    createdAt: at(-60_000),
    updatedAt: at(-1_000),
    archivedAt: null,
    settledOverride: null,
    settledAt: null,
    snoozedUntil: null,
    snoozedAt: null,
    pinnedAt: null,
    ...overrides,
  };
}

const snapshot = (threads: ReadonlyArray<OrchestrationV2ThreadShell>) =>
  ({
    kind: "snapshot",
    snapshot: {
      schemaVersion: 1,
      snapshotSequence: 1,
      threads,
      archivedThreads: [],
      projects: [],
    },
  }) satisfies OrchestrationV2ShellStreamItem;

const updated = (
  thread: OrchestrationV2ThreadShell,
  location: "active" | "archive" = "active",
): OrchestrationV2ShellStreamItem => ({ kind: "thread.updated", sequence: 2, location, thread });

/** Feeds items in order and returns every printed line. */
function run(
  items: ReadonlyArray<OrchestrationV2ShellStreamItem>,
  state: ThreadWatchState = initialThreadWatchState(null),
): ReadonlyArray<ThreadWatchLine> {
  const lines: Array<ThreadWatchLine> = [];
  for (const item of items) {
    const next = nextThreadWatchLines(state, item, NOW_MS);
    state = next.state;
    lines.push(...next.lines);
  }
  return lines;
}

const kinds = (lines: ReadonlyArray<ThreadWatchLine>) => lines.map((line) => line.kind);

describe("nextThreadWatchLines", () => {
  it("prints each existing thread, then synchronized", () => {
    const lines = run([
      snapshot([shell(), shell({ id: ThreadId.make("thread-2"), title: "Second" })]),
    ]);
    expect(kinds(lines)).toEqual(["snapshot", "snapshot", "synchronized"]);
  });

  it("ignores the project enrichment snapshots that follow", () => {
    const enrichment = {
      kind: "snapshot",
      snapshot: { ...snapshot([]).snapshot },
      resolvedRepositoryIdentityRoots: ["/repo"],
    } satisfies OrchestrationV2ShellStreamItem;
    expect(kinds(run([snapshot([shell()]), enrichment, enrichment]))).toEqual([
      "snapshot",
      "synchronized",
    ]);
  });

  it("carries the list row fields plus tickets", () => {
    const ticket = {
      tracker: "beads" as const,
      id: BeadsTicketId.make("jax-170"),
      source: "agent" as const,
      linkedAt: IsoDateTime.make("2026-06-10T11:00:00.000Z"),
    };
    const [line] = run([snapshot([shell({ tickets: [ticket] })])]);
    expect(line).toMatchObject({
      kind: "snapshot",
      thread: {
        threadId: "thread-1",
        projectId: PROJECT,
        status: "running",
        settled: false,
        parentThreadId: null,
        tickets: [ticket],
      },
    });
    expect(line?.kind === "snapshot" && "link" in line.thread).toBe(false);
  });

  it("prints a settle as updated", () => {
    const settled = shell({
      status: "completed",
      settledOverride: "settled",
      settledAt: at(0),
    });
    const lines = run([snapshot([shell()]), updated(settled)]);
    expect(lines.at(-1)).toMatchObject({
      kind: "updated",
      thread: { threadId: "thread-1", status: "completed", settled: true },
    });
  });

  it("stays quiet when only the item count and update time move", () => {
    const busier = shell({ visibleItemCount: 12, itemCount: 12, updatedAt: at(0) });
    expect(kinds(run([snapshot([shell()]), updated(busier)]))).toEqual([
      "snapshot",
      "synchronized",
    ]);
  });

  it("prints removed for an archived or deleted thread it printed", () => {
    const second = shell({ id: ThreadId.make("thread-2") });
    const lines = run([
      snapshot([shell(), second]),
      updated(shell(), "archive"),
      { kind: "thread.removed", sequence: 3, location: "active", threadId: second.id },
    ]);
    expect(lines.slice(-2)).toEqual([
      { kind: "removed", threadId: "thread-1" },
      { kind: "removed", threadId: "thread-2" },
    ]);
  });

  it("leaves out subagent children", () => {
    const child = shell({
      id: ThreadId.make("child"),
      lineage: {
        rootThreadId: ThreadId.make("thread-1"),
        parentThreadId: ThreadId.make("thread-1"),
        relationshipToParent: "subagent",
      },
    });
    expect(kinds(run([snapshot([child]), updated(child)]))).toEqual(["synchronized"]);
  });

  it("narrows to one project", () => {
    const elsewhere = shell({ id: ThreadId.make("thread-2"), projectId: OTHER_PROJECT });
    const lines = run(
      [snapshot([shell(), elsewhere]), updated({ ...elsewhere, title: "Renamed" })],
      initialThreadWatchState(PROJECT),
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ kind: "snapshot", thread: { threadId: "thread-1" } });
  });
});
