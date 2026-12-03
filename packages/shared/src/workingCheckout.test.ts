import { describe, expect, it } from "@effect/vitest";

import { resolveLiveCheckout } from "./workingCheckout.ts";

const project = {
  workspaceRoot: "/Users/me/repos/t3code",
  repositoryIdentity: { rootPath: "/Users/me/repos/t3code" },
};
const slot = "/Users/me/.treehouse/t3code-77c8e1/3/t3code";

describe("resolveLiveCheckout", () => {
  it("keeps the thread's folder when no working checkout is known", () => {
    expect(resolveLiveCheckout({ thread: { worktreePath: null }, project })).toEqual({
      cwd: "/Users/me/repos/t3code",
      location: null,
      followsAgent: false,
    });
  });

  it("labels the main checkout without following the agent", () => {
    expect(
      resolveLiveCheckout({
        thread: { worktreePath: null, workingCheckoutPath: "/Users/me/repos/t3code/" },
        project,
      }),
    ).toEqual({
      cwd: "/Users/me/repos/t3code/",
      location: { kind: "checkout" },
      followsAgent: false,
    });
  });

  it("follows the agent into a treehouse slot", () => {
    expect(
      resolveLiveCheckout({ thread: { worktreePath: null, workingCheckoutPath: slot }, project }),
    ).toEqual({ cwd: slot, location: { kind: "worktree", slot: 3 }, followsAgent: true });
  });

  it("labels the thread's own worktree without following the agent", () => {
    const worktree = "/Users/me/.t3/worktrees/t3code/feature";
    expect(
      resolveLiveCheckout({
        thread: { worktreePath: worktree, workingCheckoutPath: worktree },
        project,
      }),
    ).toEqual({ cwd: worktree, location: { kind: "worktree", slot: null }, followsAgent: false });
  });

  it("follows a worktree thread's agent back into the main checkout", () => {
    expect(
      resolveLiveCheckout({
        thread: {
          worktreePath: "/Users/me/.t3/worktrees/t3code/feature",
          workingCheckoutPath: "/Users/me/repos/t3code",
        },
        project,
      }),
    ).toMatchObject({ location: { kind: "checkout" }, followsAgent: true });
  });

  it("reads a slot number from a Windows path", () => {
    expect(
      resolveLiveCheckout({
        thread: {
          worktreePath: null,
          workingCheckoutPath: "C:\\Users\\me\\.treehouse\\t3code-1\\12\\t3code",
        },
        project,
      }).location,
    ).toEqual({ kind: "worktree", slot: 12 });
  });
});
