import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { isThreadWorking } from "@t3tools/client-runtime/state/thread-inbox";
import { useState } from "react";

import type { SidebarListItem } from "~/components/Sidebar.logic";

import { layoutHandoffTrees, nestHandoffTrees, type SidebarTreeRole } from "./threadTree";

type ThreadList = readonly EnvironmentThreadShell[];

interface SidebarPartitionLists {
  readonly pinnedThreads: ThreadList;
  readonly activeThreads: ThreadList;
  readonly workingThreads: ThreadList;
  readonly snoozedThreads: ThreadList;
  readonly settledThreads: ThreadList;
}

/** Spread over the partition: section lists with tree children nested under their parent. */
export interface HandoffTreeOverrides extends SidebarPartitionLists {
  readonly treeRoleByKey: ReadonlyMap<string, SidebarTreeRole>;
  /** The list a drop is planned against: tree children hold no place in the order. */
  readonly dropTargetItems: (items: readonly SidebarListItem[]) => readonly SidebarListItem[];
  readonly withTreeChildren: (list: ThreadList) => ThreadList;
  readonly toggleTreeFold: (parentKey: string) => void;
}

export interface HandoffTrees {
  readonly overrides: HandoffTreeOverrides;
  /** A collapsed shelf or folder still shows the open thread's whole tree. */
  readonly rootKey: (key: string | null) => string | null;
}

const EMPTY_THREADS: ThreadList = [];
const EMPTY_TREE_KEYS: ReadonlySet<string> = new Set();

const keyOf = (thread: EnvironmentThreadShell): string =>
  scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));

export function useHandoffTrees(
  partition: SidebarPartitionLists,
  routeRowThreadKey: string | null,
): HandoffTrees {
  const [foldedTreeKeys, setFoldedTreeKeys] = useState<ReadonlySet<string>>(EMPTY_TREE_KEYS);
  const trees = nestHandoffTrees(
    {
      pinned: partition.pinnedThreads,
      active: partition.activeThreads,
      working: partition.workingThreads,
      snoozed: partition.snoozedThreads,
      settled: partition.settledThreads,
    },
    isThreadWorking,
  );
  const layout = layoutHandoffTrees(trees.treeByParentKey, {
    foldedKeys: foldedTreeKeys,
    routeThreadKey: routeRowThreadKey,
  });
  const { sections } = trees;
  return {
    overrides: {
      pinnedThreads: sections.pinned,
      activeThreads: sections.active,
      workingThreads: sections.working,
      snoozedThreads: sections.snoozed,
      settledThreads: sections.settled,
      treeRoleByKey: layout.roleByKey,
      dropTargetItems: (items) =>
        items.filter(
          (item) => item.kind !== "thread" || layout.roleByKey.get(item.key)?.kind !== "child",
        ),
      withTreeChildren: (list) =>
        list.flatMap((thread) => [
          thread,
          ...(layout.childThreadsByParentKey.get(keyOf(thread)) ?? EMPTY_THREADS),
        ]),
      toggleTreeFold: (parentKey) =>
        setFoldedTreeKeys((current) => {
          const next = new Set(current);
          if (!next.delete(parentKey)) next.add(parentKey);
          return next;
        }),
    },
    rootKey: (key) => (key === null ? null : (trees.parentKeyByChildKey.get(key) ?? key)),
  };
}
