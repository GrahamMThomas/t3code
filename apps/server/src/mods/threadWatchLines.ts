import type {
  OrchestrationV2ShellStreamItem,
  OrchestrationV2ThreadShell,
  OrchestratorMcpThreadListItem,
  ProjectId,
  ThreadId,
  ThreadTicketLink,
} from "@t3tools/contracts";

import { absurd } from "effect/Function";

import { threadListRow } from "../mcp/threadListRow.ts";

export type ThreadWatchRow = Omit<OrchestratorMcpThreadListItem, "link"> & {
  readonly tickets: ReadonlyArray<ThreadTicketLink>;
};

export type ThreadWatchLine =
  | { readonly kind: "snapshot"; readonly thread: ThreadWatchRow }
  | { readonly kind: "synchronized" }
  | { readonly kind: "updated"; readonly thread: ThreadWatchRow }
  | { readonly kind: "removed"; readonly threadId: ThreadId };

export interface ThreadWatchState {
  /** Null watches every project. */
  readonly projectId: ProjectId | null;
  /** Each printed thread's row, minus the fields that change on every item. */
  readonly printed: ReadonlyMap<ThreadId, string>;
}

export const initialThreadWatchState = (projectId: ProjectId | null): ThreadWatchState => ({
  projectId,
  printed: new Map(),
});

const watchRow = (shell: OrchestrationV2ThreadShell, nowMs: number): ThreadWatchRow => ({
  ...threadListRow(shell, nowMs),
  tickets: shell.tickets ?? [],
});

// itemCount and updatedAt move on every message item, so they alone never print a line.
const stateKey = ({ itemCount: _itemCount, updatedAt: _updatedAt, ...rest }: ThreadWatchRow) =>
  JSON.stringify(rest);

const watched = (state: ThreadWatchState, shell: OrchestrationV2ThreadShell) =>
  shell.lineage.relationshipToParent !== "subagent" &&
  (state.projectId === null || shell.projectId === state.projectId);

/** Turns one shell stream item into the lines `t3 thread watch` prints. */
export const nextThreadWatchLines = (
  state: ThreadWatchState,
  item: OrchestrationV2ShellStreamItem,
  nowMs: number,
): { readonly state: ThreadWatchState; readonly lines: ReadonlyArray<ThreadWatchLine> } => {
  const printed = new Map(state.printed);
  const lines: Array<ThreadWatchLine> = [];
  const remove = (threadId: ThreadId) => {
    if (printed.delete(threadId)) lines.push({ kind: "removed", threadId });
  };

  switch (item.kind) {
    case "snapshot":
      // Project enrichment refreshes reuse the snapshot kind; only the authoritative one lists threads.
      if (item.resolvedRepositoryIdentityRoots !== undefined) break;
      for (const shell of item.snapshot.threads.filter((thread) => watched(state, thread))) {
        const row = watchRow(shell, nowMs);
        printed.set(row.threadId, stateKey(row));
        lines.push({ kind: "snapshot", thread: row });
      }
      lines.push({ kind: "synchronized" });
      break;
    case "thread.updated": {
      if (item.location === "archive" || !watched(state, item.thread)) {
        remove(item.thread.id);
        break;
      }
      const row = watchRow(item.thread, nowMs);
      const key = stateKey(row);
      if (printed.get(row.threadId) !== key) {
        printed.set(row.threadId, key);
        lines.push({ kind: "updated", thread: row });
      }
      break;
    }
    case "thread.removed":
      if (item.location === "active") remove(item.threadId);
      break;
    // Only sent to subscribers that pass acceptShellDeltas, which `t3 thread watch` does not.
    case "cursor":
    case "thread.patched":
    case "synchronized":
    case "snapshot-required":
    case "project.updated":
    case "project.removed":
      break;
    default:
      return absurd(item);
  }
  return { state: { ...state, printed }, lines };
};
