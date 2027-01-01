import type { ThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import type { ScopedThreadRef, ThreadTicketLink } from "@t3tools/contracts";
import type { ReactNode } from "react";

import { ThreadTicketChips } from "~/components/tickets/ThreadTicketChips";

import { type GpuPlace, gpuPlace } from "./gpuPlace";
import { ThreadGpuPlaceLabel, useGpuPlaceLabel } from "./ThreadGpuPlaceLabel";
import {
  type SidebarTreeTrunk,
  ThreadTreeConnector,
  ThreadTreeOpenCount,
} from "./ThreadTreeConnector";
import type { SidebarTreeRole } from "./threadTree";
import { ThreadWakeReasonLabel, useWakeReasonLabel } from "./ThreadWakeReasonLabel";
import { topWakeReason, type WakeReason } from "./wakeReason";

export interface ThreadRowMods {
  readonly wakeReason: WakeReason | null;
  /** The thread's place in the graphics card's line; a wake reason outranks it. */
  readonly gpuPlace: GpuPlace | null;
  /** The status text read aloud for a mod's status, or null to keep the row's own. */
  readonly statusLabel: string | null;
  readonly treeChild: boolean;
  /** A sleeping parent shows how many of its handed-off threads are still open. */
  readonly treeOpenCount: number | null;
  readonly treeConnector: ReactNode;
}

export function useThreadRowMods(input: {
  readonly status: ThreadListStatus;
  readonly hasTopStatus: boolean;
  readonly tags: ReadonlyArray<string> | undefined;
  readonly treeRole: SidebarTreeRole | null;
  readonly treeTrunk: SidebarTreeTrunk;
  readonly threadKey: string;
  readonly onToggleTreeFold: (parentKey: string) => void;
}): ThreadRowMods {
  const wakeReasonLabel = useWakeReasonLabel();
  const gpuPlaceLabel = useGpuPlaceLabel();
  const { status, treeRole } = input;
  // A question the user must answer outranks every tag.
  const tags =
    status === "approval" || status === "input" || status === "request" ? undefined : input.tags;
  const wakeReason = topWakeReason(tags);
  const gpu = wakeReason === null ? gpuPlace(tags) : null;
  return {
    wakeReason,
    gpuPlace: gpu,
    statusLabel:
      wakeReason !== null ? wakeReasonLabel(wakeReason) : gpu !== null ? gpuPlaceLabel(gpu) : null,
    treeChild: treeRole?.kind === "child",
    treeOpenCount:
      treeRole?.kind === "parent" && treeRole.openCount > 0 && !input.hasTopStatus
        ? treeRole.openCount
        : null,
    treeConnector:
      treeRole === null ? null : (
        <ThreadTreeConnector
          role={treeRole}
          trunk={input.treeTrunk}
          threadKey={input.threadKey}
          onToggleFold={input.onToggleTreeFold}
        />
      ),
  };
}

/** The row status slot's wake reason, GPU place or open-children count, or null to fall through. */
export function threadRowModStatus(mods: ThreadRowMods): ReactNode {
  if (mods.wakeReason !== null) {
    return <ThreadWakeReasonLabel reason={mods.wakeReason} iconClassName="size-3.5" />;
  }
  if (mods.gpuPlace !== null) return <ThreadGpuPlaceLabel place={mods.gpuPlace} />;
  if (mods.treeOpenCount !== null) {
    return <ThreadTreeOpenCount count={mods.treeOpenCount} iconClassName="size-3.5" />;
  }
  return null;
}

/** The same, sized for the time slot; a woken parent leaves the slot to its wake status. */
export function threadRowModTimeStatus(mods: ThreadRowMods, isWoke: boolean): ReactNode {
  if (mods.wakeReason !== null) {
    return (
      <ThreadWakeReasonLabel reason={mods.wakeReason} className="text-xs" iconClassName="size-3" />
    );
  }
  if (mods.gpuPlace !== null) {
    return <ThreadGpuPlaceLabel place={mods.gpuPlace} className="text-xs" />;
  }
  if (mods.treeOpenCount !== null && !isWoke) {
    return (
      <span className="text-xs">
        <ThreadTreeOpenCount count={mods.treeOpenCount} iconClassName="size-3" />
      </span>
    );
  }
  return null;
}

/** The issues slot with the thread's linked tickets ahead of its issue badge. */
export function withThreadTickets(
  issueBadge: ReactNode,
  threadRef: ScopedThreadRef,
  tickets: ReadonlyArray<ThreadTicketLink>,
): ReactNode {
  if (tickets.length === 0) return issueBadge;
  return (
    <>
      <ThreadTicketChips threadRef={threadRef} tickets={tickets} />
      {issueBadge}
    </>
  );
}
