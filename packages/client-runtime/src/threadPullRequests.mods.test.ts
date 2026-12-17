import type { ThreadPullRequestLink, ThreadPullRequestSnapshot } from "@t3tools/contracts";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { resolveThreadPullRequestBadge, reviewMarkOf } from "./threadPullRequests.ts";

// Remove ES2023 array methods to match Hermes on mobile.
beforeEach(() => {
  const methods = ["toSorted", "toReversed", "toSpliced"] as const;
  const descriptors = methods.map((method) =>
    Object.getOwnPropertyDescriptor(Array.prototype, method),
  );
  for (const method of methods) Reflect.deleteProperty(Array.prototype, method);
  return () => {
    for (const [index, method] of methods.entries()) {
      const descriptor = descriptors[index];
      if (descriptor) Reflect.defineProperty(Array.prototype, method, descriptor);
    }
  };
});

function snapshot(input: Partial<ThreadPullRequestSnapshot> = {}): ThreadPullRequestSnapshot {
  return {
    state: "open",
    title: "Change",
    headBranch: "feature",
    baseBranch: "main",
    isDraft: false,
    updatedAt: "2026-01-01T00:00:00.000Z",
    syncedAt: "2026-01-01T00:00:00.000Z",
    ...input,
  };
}

function link(
  number: number,
  input: Partial<Omit<ThreadPullRequestLink, "number">> = {},
): ThreadPullRequestLink {
  return {
    host: "github.com",
    repository: "pingdotgg/t3code",
    number,
    url: `https://github.com/pingdotgg/t3code/pull/${number}`,
    source: "manual",
    linkedAt: `2026-01-01T00:00:${String(number).padStart(2, "0")}.000Z`,
    snapshot: null,
    stack: null,
    ...input,
  };
}

describe("resolveThreadPullRequestBadge", () => {
  it("names the only open pull request among older ones, stacked or not", () => {
    const merged = link(1, { snapshot: snapshot({ state: "merged", headBranch: "base" }) });
    const unrelated = link(2, { snapshot: snapshot({ headBranch: "other" }) });
    const stacked = link(3, { snapshot: snapshot({ headBranch: "top", baseBranch: "base" }) });
    expect(resolveThreadPullRequestBadge([merged, unrelated])).toEqual({
      kind: "single-open",
      total: 2,
      state: "open",
    });
    expect(resolveThreadPullRequestBadge([merged, stacked])).toEqual({
      kind: "single-open",
      total: 2,
      state: "open",
    });
    expect(resolveThreadPullRequestBadge([unrelated])).toEqual({
      kind: "pull-request",
      others: 0,
      state: "open",
    });
  });
});

describe("reviewMarkOf", () => {
  it.each([
    [{ reviewDecision: "approved" }, "approved"],
    [{ reviewDecision: "approved", viewerReview: "none" }, null],
    [{ reviewDecision: "approved", viewerReview: "requested" }, "review-requested"],
    [{ reviewDecision: null, viewerReview: "re-requested" }, "re-review-requested"],
    [{ reviewDecision: "approved", viewerReview: "changes-requested" }, "changes-requested"],
    [{}, null],
  ] as const)("%o shows %s", (pullRequest, mark) => {
    expect(reviewMarkOf(pullRequest)).toBe(mark);
  });
});
