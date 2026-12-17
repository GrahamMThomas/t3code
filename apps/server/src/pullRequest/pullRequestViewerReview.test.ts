import { describe, expect, it } from "@effect/vitest";

import { viewerReviewOf } from "./pullRequestViewerReview.ts";

const review = (login: string, state: "approved" | "changes-requested" | "other") => ({
  login,
  state,
});

describe("viewerReviewOf", () => {
  it.each([
    { name: "own pull request", author: "Graham", requested: [], latest: [], want: undefined },
    { name: "requested, no review yet", requested: ["graham"], latest: [], want: "requested" },
    {
      name: "requested again after a comment-only review",
      requested: ["GRAHAM"],
      latest: [review("graham", "other")],
      want: "re-requested",
    },
    {
      name: "approved",
      requested: [],
      latest: [review("someone", "changes-requested"), review("graham", "approved")],
      want: "approved",
    },
    {
      name: "changes requested",
      requested: [],
      latest: [review("graham", "changes-requested")],
      want: "changes-requested",
    },
    { name: "commented only", requested: [], latest: [review("graham", "other")], want: "none" },
    { name: "not involved", requested: ["someone"], latest: [], want: "none" },
  ] as const)("$name", ({ requested, latest, want, ...rest }) => {
    const author = "author" in rest ? rest.author : "teammate";
    expect(viewerReviewOf({ author, viewer: "graham", reviewers: { requested, latest } })).toBe(
      want,
    );
  });

  it("is unknown without a viewer", () => {
    expect(
      viewerReviewOf({
        author: "teammate",
        viewer: null,
        reviewers: { requested: ["graham"], latest: [] },
      }),
    ).toBeUndefined();
  });
});
