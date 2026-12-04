import type { PullRequestComment, PullRequestReviewThread } from "@t3tools/contracts";
import { assert, describe, it } from "@effect/vitest";

import { hasReviewActivitySince } from "./pullRequestReviewWake.ts";

const actor = (login: string) => ({ login, name: null, avatarUrl: null });

const SNOOZED_AT = "2026-12-03T12:00:00.000Z";
const BEFORE = "2026-12-03T11:00:00.000Z";
const AFTER = "2026-12-03T13:00:00.000Z";

const comment = (login: string, createdAt: string, body = "Looks off"): PullRequestComment => ({
  id: `${login}-${createdAt}`,
  kind: "review",
  author: actor(login),
  body,
  createdAt,
  url: null,
  path: null,
  reviewState: "COMMENTED",
});

const lineThread = (login: string, createdAt: string): PullRequestReviewThread => ({
  id: `thread-${login}`,
  path: "src/a.ts",
  line: 3,
  side: "right",
  isResolved: false,
  isOutdated: false,
  comments: [{ id: `line-${login}`, author: actor(login), body: "nit", createdAt, url: null }],
});

const wakes = (
  comments: ReadonlyArray<PullRequestComment>,
  threads: ReadonlyArray<PullRequestReviewThread> = [],
) => hasReviewActivitySince({ comments, reviewThreads: threads }, SNOOZED_AT, "graham");

describe("hasReviewActivitySince", () => {
  it("wakes on a comment-only review from someone else after the snooze", () => {
    assert.isTrue(wakes([comment("reviewer", AFTER)]));
  });

  it("wakes on a line comment posted in a review thread", () => {
    assert.isTrue(wakes([], [lineThread("reviewer", AFTER)]));
  });

  it("ignores remarks from before the snooze and the author's own remarks", () => {
    assert.isFalse(wakes([comment("reviewer", BEFORE), comment("Graham", AFTER)]));
  });

  it("ignores a review bot's acknowledgement", () => {
    const acknowledgement = comment(
      "coderabbitai[bot]",
      AFTER,
      "<!-- This is an auto-generated reply by CodeRabbit --><summary>✅ Actions performed</summary> Review triggered.",
    );
    assert.isFalse(wakes([acknowledgement]));
  });
});
