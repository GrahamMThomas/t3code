import { type VcsStatusResult } from "@t3tools/contracts";
import { describe, expect, it } from "@effect/vitest";

import { prStatusIndicator } from "./ThreadStatusIndicators";

describe("prStatusIndicator review state", () => {
  const openPr: NonNullable<VcsStatusResult["pr"]> = {
    number: 42,
    title: "PR branch",
    url: "https://github.com/pingdotgg/t3code/pull/42",
    baseRef: "main",
    headRef: "feature/current",
    state: "open",
  };

  it("shows the review state of an open pull request", () => {
    const indicator = prStatusIndicator(openPr, undefined, "review-required");
    expect(indicator?.reviewDecision).toBe("review-required");
    expect(indicator?.tooltipLead).toBe("PR #42 - Open · Awaiting review");
  });

  it("hides the review state on drafts and finished pull requests", () => {
    for (const pr of [
      { ...openPr, isDraft: true },
      { ...openPr, state: "merged" as const },
    ]) {
      const indicator = prStatusIndicator(pr, undefined, "approved");
      expect(indicator?.reviewDecision).toBeNull();
      expect(indicator?.tooltipLead).not.toContain("Approved");
    }
  });

  it("leaves the tooltip alone when no review state is known", () => {
    expect(prStatusIndicator(openPr, undefined, null)?.tooltipLead).toBe("PR #42 - Open");
  });
});
