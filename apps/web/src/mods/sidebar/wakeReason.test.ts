import { describe, expect, it } from "vite-plus/test";

import { topWakeReason, wakeReasonTags } from "./wakeReason";

describe("topWakeReason", () => {
  it("is null without wake tags", () => {
    expect(topWakeReason(undefined)).toBeNull();
    expect(topWakeReason(["private"])).toBeNull();
  });

  it("picks the most urgent kind and counts the rest", () => {
    expect(topWakeReason(["wake:approved", "wake:ci", "wake:comment"])).toEqual({
      kind: "ci",
      more: 2,
    });
    expect(topWakeReason(["wake:review", "wake:changes"])).toEqual({ kind: "changes", more: 1 });
  });

  it("puts a planner's join wakes first and names the ticket to fire", () => {
    expect(topWakeReason(["wake:ci", "wake:fire:jax-166"])).toEqual({
      kind: "fire",
      ticket: "jax-166",
      more: 1,
    });
    expect(topWakeReason(["wake:fire:jax-1", "wake:fire:jax-2"])).toEqual({
      kind: "fire",
      ticket: "jax-1",
      more: 1,
    });
    expect(topWakeReason(["wake:approved", "wake:integrate"])).toEqual({
      kind: "integrate",
      more: 1,
    });
  });

  it("ignores a fire tag without a ticket", () => {
    expect(topWakeReason(["wake:fire:"])).toBeNull();
    expect(topWakeReason(["wake:fire"])).toBeNull();
  });

  it("ignores unknown kinds", () => {
    expect(topWakeReason(["wake:deploy"])).toBeNull();
    expect(topWakeReason(["wake:deploy", "wake:comment"])).toEqual({ kind: "comment", more: 0 });
  });
});

describe("wakeReasonTags", () => {
  it("keeps every wake tag, unknown kinds included", () => {
    expect(wakeReasonTags(["private", "wake:ci", "wake:deploy"])).toEqual([
      "wake:ci",
      "wake:deploy",
    ]);
  });
});
