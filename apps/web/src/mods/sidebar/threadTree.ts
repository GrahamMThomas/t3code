import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";

import type { SidebarSection } from "~/components/Sidebar.logic";

type TreeThread = Pick<EnvironmentThreadShell, "environmentId" | "id" | "lineage" | "createdAt">;

export type SidebarSectionLists<T> = { readonly [S in SidebarSection]: readonly T[] };

/** Neediest first: a tree sits in the first section any member belongs to. */
const SECTION_ORDER: readonly SidebarSection[] = [
  "pinned",
  "active",
  "working",
  "snoozed",
  "settled",
];

export interface HandoffChild<T> {
  readonly thread: T;
  /** Where the child sits on its own; it keeps that section's row actions. */
  readonly section: SidebarSection;
  /** Working or needing the user, so it draws as a full row. */
  readonly open: boolean;
  readonly needsYou: boolean;
}

export interface HandoffTree<T> {
  readonly section: SidebarSection;
  /** Open children first, then the rest, each oldest first. */
  readonly children: readonly HandoffChild<T>[];
  readonly openCount: number;
}

export interface NestedSidebarSections<T> {
  /** Each tree's parent moves to the tree's section; its children leave the lists. */
  readonly sections: SidebarSectionLists<T>;
  readonly treeByParentKey: ReadonlyMap<string, HandoffTree<T>>;
  readonly parentKeyByChildKey: ReadonlyMap<string, string>;
}

const keyOf = (thread: TreeThread): string =>
  scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));

const handoffParentKey = (thread: TreeThread): string | null =>
  thread.lineage.relationshipToParent === "handoff" && thread.lineage.parentThreadId !== null
    ? scopedThreadKey(scopeThreadRef(thread.environmentId, thread.lineage.parentThreadId))
    : null;

/**
 * Nests each handed-off thread under its topmost listed handoff ancestor. A child whose
 * parent is not listed here (archived, filtered out) keeps its own row.
 */
export function nestHandoffTrees<T extends TreeThread>(
  lists: SidebarSectionLists<T>,
  isWorking: (thread: T) => boolean,
): NestedSidebarSections<T> {
  const placed = new Map<string, { readonly thread: T; readonly section: SidebarSection }>();
  for (const section of SECTION_ORDER) {
    for (const thread of lists[section]) placed.set(keyOf(thread), { thread, section });
  }
  const parentKeyByChildKey = new Map<string, string>();
  for (const [key, { thread }] of placed) {
    const root = listedHandoffRoot(thread, placed);
    if (root !== null) parentKeyByChildKey.set(key, root);
  }
  if (parentKeyByChildKey.size === 0) {
    return { sections: lists, treeByParentKey: new Map(), parentKeyByChildKey };
  }

  const childrenByParent = new Map<string, HandoffChild<T>[]>();
  for (const [childKey, parentKey] of parentKeyByChildKey) {
    const { thread, section } = placed.get(childKey)!;
    const open = section === "pinned" || section === "active" || section === "working";
    const child = { thread, section, open, needsYou: open && !isWorking(thread) };
    childrenByParent.set(parentKey, [...(childrenByParent.get(parentKey) ?? []), child]);
  }
  const treeByParentKey = new Map<string, HandoffTree<T>>();
  for (const [parentKey, children] of childrenByParent) {
    const sections = [placed.get(parentKey)!.section, ...children.map((child) => child.section)];
    treeByParentKey.set(parentKey, {
      section: SECTION_ORDER.find((section) => sections.includes(section))!,
      children: children.toSorted(
        (left, right) =>
          Number(right.open) - Number(left.open) ||
          left.thread.createdAt.localeCompare(right.thread.createdAt),
      ),
      openCount: children.filter((child) => child.open).length,
    });
  }
  return {
    sections: relocateTrees(lists, treeByParentKey, parentKeyByChildKey, placed),
    treeByParentKey,
    parentKeyByChildKey,
  };
}

function listedHandoffRoot<T extends TreeThread>(
  thread: T,
  placed: ReadonlyMap<string, { readonly thread: T }>,
): string | null {
  const visited = new Set([keyOf(thread)]);
  let root: string | null = null;
  let parentKey = handoffParentKey(thread);
  while (parentKey !== null && !visited.has(parentKey)) {
    const parent = placed.get(parentKey);
    if (parent === undefined) break;
    visited.add(parentKey);
    root = parentKey;
    parentKey = handoffParentKey(parent.thread);
  }
  return root;
}

// The parent takes the slot of the first member listed in the tree's section.
function relocateTrees<T extends TreeThread>(
  lists: SidebarSectionLists<T>,
  treeByParentKey: ReadonlyMap<string, HandoffTree<T>>,
  parentKeyByChildKey: ReadonlyMap<string, string>,
  placed: ReadonlyMap<string, { readonly thread: T }>,
): SidebarSectionLists<T> {
  const relocate = (section: SidebarSection): readonly T[] => {
    const inserted = new Set<string>();
    return lists[section].flatMap((thread) => {
      const key = keyOf(thread);
      const parentKey = parentKeyByChildKey.get(key) ?? (treeByParentKey.has(key) ? key : null);
      if (parentKey === null) return [thread];
      if (treeByParentKey.get(parentKey)!.section !== section || inserted.has(parentKey)) {
        return [];
      }
      inserted.add(parentKey);
      return [placed.get(parentKey)!.thread];
    });
  };
  return {
    pinned: relocate("pinned"),
    active: relocate("active"),
    working: relocate("working"),
    snoozed: relocate("snoozed"),
    settled: relocate("settled"),
  };
}

/** How a row draws inside a handoff tree. */
export type SidebarTreeRole =
  | {
      readonly kind: "parent";
      readonly folded: boolean;
      readonly openCount: number;
      /** At least one child row draws below, so the trunk line drops. */
      readonly hasChildRows: boolean;
    }
  | {
      readonly kind: "child";
      readonly section: SidebarSection;
      readonly open: boolean;
      readonly needsYou: boolean;
      readonly last: boolean;
    };

/** The row below a tree's last child that reveals or hides its older finished threads. */
export interface HandoffTreeMore {
  readonly parentKey: string;
  readonly count: number;
  readonly expanded: boolean;
}

export interface HandoffTreeLayout<T> {
  readonly roleByKey: ReadonlyMap<string, SidebarTreeRole>;
  readonly moreByLastChildKey: ReadonlyMap<string, HandoffTreeMore>;
  readonly childThreadsByParentKey: ReadonlyMap<string, readonly T[]>;
}

const FINISHED_PREVIEW_COUNT = 2;

/** Finished children past the newest few, which a tree tucks away; never the open thread. */
function olderFinishedChildren<T extends TreeThread>(
  tree: HandoffTree<T>,
  routeThreadKey: string | null,
): readonly HandoffChild<T>[] {
  return tree.children
    .filter((child) => !child.open)
    .slice(0, -FINISHED_PREVIEW_COUNT)
    .filter((child) => keyOf(child.thread) !== routeThreadKey);
}

/** The rows each tree draws; a folded tree still shows the open thread. */
export function layoutHandoffTrees<T extends TreeThread>(
  treeByParentKey: ReadonlyMap<string, HandoffTree<T>>,
  input: {
    readonly foldedKeys: ReadonlySet<string>;
    readonly showAllKeys: ReadonlySet<string>;
    readonly routeThreadKey: string | null;
  },
): HandoffTreeLayout<T> {
  const roleByKey = new Map<string, SidebarTreeRole>();
  const moreByLastChildKey = new Map<string, HandoffTreeMore>();
  const childThreadsByParentKey = new Map<string, readonly T[]>();
  for (const [parentKey, tree] of treeByParentKey) {
    const folded = input.foldedKeys.has(parentKey);
    const expanded = input.showAllKeys.has(parentKey);
    const older = folded ? [] : olderFinishedChildren(tree, input.routeThreadKey);
    const shown = folded
      ? tree.children.filter((child) => keyOf(child.thread) === input.routeThreadKey)
      : expanded
        ? tree.children
        : tree.children.filter((child) => !older.includes(child));
    const lastShown = shown.at(-1);
    if (older.length > 0 && lastShown !== undefined) {
      moreByLastChildKey.set(keyOf(lastShown.thread), { parentKey, count: older.length, expanded });
    }
    roleByKey.set(parentKey, {
      kind: "parent",
      folded,
      openCount: tree.openCount,
      hasChildRows: shown.length > 0,
    });
    shown.forEach((child, index) => {
      roleByKey.set(keyOf(child.thread), {
        kind: "child",
        section: child.section,
        open: child.open,
        needsYou: child.needsYou,
        last: index === shown.length - 1 && older.length === 0,
      });
    });
    childThreadsByParentKey.set(
      parentKey,
      shown.map((child) => child.thread),
    );
  }
  return { roleByKey, moreByLastChildKey, childThreadsByParentKey };
}
