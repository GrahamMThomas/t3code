import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { layoutHandoffTrees, nestHandoffTrees, type SidebarSectionLists } from "./threadTree";

const ENV = EnvironmentId.make("env");

interface Shell {
  readonly environmentId: EnvironmentId;
  readonly id: ThreadId;
  readonly createdAt: string;
  readonly working: boolean;
  readonly lineage: {
    readonly rootThreadId: ThreadId;
    readonly parentThreadId: ThreadId | null;
    readonly relationshipToParent: "fork" | "subagent" | "handoff" | null;
  };
}

function shell(
  id: string,
  input: {
    parent?: string;
    relationship?: "fork" | "handoff";
    working?: boolean;
    at?: string;
  } = {},
): Shell {
  return {
    environmentId: ENV,
    id: ThreadId.make(id),
    createdAt: input.at ?? "2026-12-16T00:00:00.000Z",
    working: input.working ?? false,
    lineage: {
      rootThreadId: ThreadId.make(id),
      parentThreadId: input.parent === undefined ? null : ThreadId.make(input.parent),
      relationshipToParent: input.parent === undefined ? null : (input.relationship ?? "handoff"),
    },
  };
}

const key = (id: string) => `${ENV}:${id}`;
const ids = (list: readonly Shell[]) => list.map((thread) => thread.id as string);

function lists(partial: Partial<SidebarSectionLists<Shell>>): SidebarSectionLists<Shell> {
  return { pinned: [], active: [], working: [], snoozed: [], settled: [], ...partial };
}

const nest = (input: Partial<SidebarSectionLists<Shell>>) =>
  nestHandoffTrees(lists(input), (thread) => thread.working);

describe("nestHandoffTrees", () => {
  it("pulls a snoozed parent into Top when a child needs the user", () => {
    const { sections, treeByParentKey } = nest({
      active: [shell("other"), shell("child-a", { parent: "planner" })],
      working: [shell("child-b", { parent: "planner", working: true })],
      snoozed: [shell("planner")],
    });
    expect(ids(sections.active)).toEqual(["other", "planner"]);
    expect(sections.working).toEqual([]);
    expect(sections.snoozed).toEqual([]);
    const tree = treeByParentKey.get(key("planner"));
    expect(tree?.section).toBe("active");
    expect(tree?.openCount).toBe(2);
    expect(tree?.children.map((child) => [child.thread.id, child.needsYou])).toEqual([
      ["child-a", true],
      ["child-b", false],
    ]);
  });

  it("sits in Working while a child works, and Settled only when every member settled", () => {
    const working = nest({
      working: [shell("child", { parent: "planner", working: true })],
      settled: [shell("planner")],
    });
    expect(ids(working.sections.working)).toEqual(["planner"]);
    expect(working.sections.settled).toEqual([]);

    const settled = nest({
      settled: [shell("planner"), shell("child", { parent: "planner" })],
    });
    expect(ids(settled.sections.settled)).toEqual(["planner"]);
  });

  it("orders open children first, then the rest, each oldest first", () => {
    const { treeByParentKey } = nest({
      active: [shell("planner")],
      settled: [shell("done-old", { parent: "planner", at: "2026-12-16T01:00:00.000Z" })],
      working: [
        shell("open-new", { parent: "planner", working: true, at: "2026-12-16T03:00:00.000Z" }),
        shell("open-old", { parent: "planner", working: true, at: "2026-12-16T02:00:00.000Z" }),
      ],
    });
    expect(treeByParentKey.get(key("planner"))?.children.map((child) => child.thread.id)).toEqual([
      "open-old",
      "open-new",
      "done-old",
    ]);
  });

  it("keeps a child's own row when its parent is not listed, or it is a fork", () => {
    const { sections, treeByParentKey } = nest({
      active: [shell("orphan", { parent: "archived" }), shell("planner")],
      settled: [shell("fork", { parent: "planner", relationship: "fork" })],
    });
    expect(ids(sections.active)).toEqual(["orphan", "planner"]);
    expect(ids(sections.settled)).toEqual(["fork"]);
    expect(treeByParentKey.size).toBe(0);
  });

  it("nests a handoff's own handoff under the topmost listed ancestor", () => {
    const { parentKeyByChildKey } = nest({
      active: [shell("planner"), shell("child", { parent: "planner" })],
      working: [shell("grandchild", { parent: "child", working: true })],
    });
    expect(parentKeyByChildKey.get(key("child"))).toBe(key("planner"));
    expect(parentKeyByChildKey.get(key("grandchild"))).toBe(key("planner"));
  });

  it("survives a parent cycle", () => {
    const { sections } = nest({
      active: [shell("a", { parent: "b" }), shell("b", { parent: "a" })],
    });
    expect(sections.active.length).toBeLessThanOrEqual(2);
  });
});

describe("layoutHandoffTrees", () => {
  const { treeByParentKey } = nest({
    active: [shell("planner"), shell("child-a", { parent: "planner" })],
    settled: [shell("child-b", { parent: "planner" })],
  });

  it("marks the last child row and the parent's open count", () => {
    const layout = layoutHandoffTrees(treeByParentKey, {
      foldedKeys: new Set(),
      showAllKeys: new Set(),
      routeThreadKey: null,
    });
    expect(ids(layout.childThreadsByParentKey.get(key("planner")) ?? [])).toEqual([
      "child-a",
      "child-b",
    ]);
    expect(layout.roleByKey.get(key("planner"))).toEqual({
      kind: "parent",
      folded: false,
      openCount: 1,
      hasChildRows: true,
    });
    expect(layout.roleByKey.get(key("child-b"))).toMatchObject({
      kind: "child",
      section: "settled",
      open: false,
      last: true,
    });
  });

  it("folds to just the open thread", () => {
    const layout = layoutHandoffTrees(treeByParentKey, {
      foldedKeys: new Set([key("planner")]),
      showAllKeys: new Set(),
      routeThreadKey: key("child-b"),
    });
    expect(ids(layout.childThreadsByParentKey.get(key("planner")) ?? [])).toEqual(["child-b"]);
    expect(layout.roleByKey.has(key("child-a"))).toBe(false);
  });

  it("tucks older finished threads behind a more row until the user shows all", () => {
    const at = (hour: number) => `2026-12-16T0${hour}:00:00.000Z`;
    const { treeByParentKey: trees } = nest({
      active: [shell("planner"), shell("open", { parent: "planner", at: at(0) })],
      settled: [1, 2, 3, 4].map((hour) =>
        shell(`done-${hour}`, { parent: "planner", at: at(hour) }),
      ),
    });
    const rows = (input: { showAll?: boolean; folded?: boolean; route?: string }) => {
      const only = (on: boolean | undefined) => new Set(on ? [key("planner")] : []);
      const layout = layoutHandoffTrees(trees, {
        foldedKeys: only(input.folded),
        showAllKeys: only(input.showAll),
        routeThreadKey: input.route === undefined ? null : key(input.route),
      });
      const last = layout.roleByKey.get(key("done-4"));
      return {
        shown: ids(layout.childThreadsByParentKey.get(key("planner")) ?? []),
        more: layout.moreByLastChildKey.get(key("done-4")),
        lastLineEnds: last?.kind === "child" ? last.last : null,
      };
    };
    const more = { parentKey: key("planner"), count: 2, expanded: false };

    expect(rows({}), "capped").toEqual({
      shown: ["open", "done-3", "done-4"],
      more,
      lastLineEnds: false,
    });
    expect(rows({ route: "done-1" }), "the open thread stays listed").toMatchObject({
      shown: ["open", "done-1", "done-3", "done-4"],
      more: { count: 1 },
    });
    expect(rows({ showAll: true }), "expanded").toEqual({
      shown: ["open", "done-1", "done-2", "done-3", "done-4"],
      more: { ...more, expanded: true },
      lastLineEnds: false,
    });
    expect(rows({ folded: true, showAll: true }), "folded").toEqual({
      shown: [],
      more: undefined,
      lastLineEnds: null,
    });
  });
});
