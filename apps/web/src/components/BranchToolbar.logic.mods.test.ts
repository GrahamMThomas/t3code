import { describe, expect, it } from "vite-plus/test";

import { resolveBranchToolbarPrBranch } from "./BranchToolbar.logic";

describe("resolveBranchToolbarPrBranch", () => {
  it("shows the working checkout's own branch PR whatever the thread's branch", () => {
    expect(
      resolveBranchToolbarPrBranch({
        activeThreadBranch: "main",
        resolvedActiveBranch: "agent/live-view",
        showsWorkingCheckout: true,
      }),
    ).toBe("agent/live-view");
  });
});
