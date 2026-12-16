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
