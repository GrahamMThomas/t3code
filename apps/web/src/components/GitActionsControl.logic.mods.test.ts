import { type VcsStatusResult } from "@t3tools/contracts";
import { assert, describe, it } from "vite-plus/test";
import { resolveChangesTotals } from "./GitActionsControl.logic";

function status(overrides: Partial<VcsStatusResult> = {}): VcsStatusResult {
  return {
    isRepo: true,
    hasPrimaryRemote: true,
    isDefaultRef: false,
    refName: "feature/test",
    hasWorkingTreeChanges: false,
    workingTree: {
      files: [],
      insertions: 0,
      deletions: 0,
    },
    hasUpstream: true,
    aheadCount: 0,
    behindCount: 0,
    pr: null,
    ...overrides,
  };
}

describe("resolveChangesTotals", () => {
  it("prefers uncommitted changes over the branch total and the panel's comparison", () => {
    const dirtyBranch = status({
      branchChanges: { baseRef: "origin/master", insertions: 20, deletions: 3 },
      workingTree: {
        files: [{ path: "a.ts", insertions: 1, deletions: 0 }],
        insertions: 1,
        deletions: 0,
      },
    });
    const expected = {
      insertions: 1,
      deletions: 0,
      baseRef: null,
      breakdown: {
        code: { additions: 1, deletions: 0 },
        tests: { additions: 0, deletions: 0 },
        mocks: { additions: 0, deletions: 0 },
        generated: { additions: 0, deletions: 0 },
        docs: { additions: 0, deletions: 0 },
      },
    };
    assert.deepEqual(resolveChangesTotals(dirtyBranch), expected);
    assert.deepEqual(
      resolveChangesTotals(dirtyBranch, {
        id: "branch-range",
        kind: "branch-range",
        title: "Changes vs origin/master",
        baseRef: "origin/master",
        headRef: "feature/test",
        diff: "",
        diffHash: "hash",
        truncated: false,
        files: [{ path: "a.ts", previousPath: null, additions: 21, deletions: 3 }],
      }),
      expected,
    );
  });
});
