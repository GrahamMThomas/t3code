import { resolveThreadPullRequestBadge } from "@t3tools/client-runtime/thread-pull-requests";
import { EnvironmentId, type ThreadPullRequestLink } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";

import { render } from "../../test/render";
import { InlineButton } from "./ui/button";
import { ThreadPullRequestBadgeControl } from "./ThreadStatusIndicators";

function link(number: number, state: "open" | "merged"): ThreadPullRequestLink {
  return {
    host: "github.com",
    repository: "example/repo",
    number,
    url: `https://github.com/example/repo/pull/${number}`,
    source: "manual",
    linkedAt: "2026-01-01T00:00:00Z",
    stack: null,
    snapshot: {
      state,
      title: `Change ${number}`,
      headBranch: `change-${number}`,
      baseBranch: "main",
      isDraft: false,
      updatedAt: null,
      syncedAt: "2026-01-03T00:00:00Z",
    },
  };
}

it("shows the one open PR's number as a link beside a count that opens the list", async () => {
  const pullRequests = [link(10, "merged"), link(13152, "open")];
  const onOpenList = vi.fn();
  await using screen = await render(
    <ThreadPullRequestBadgeControl
      render={<InlineButton />}
      badge={resolveThreadPullRequestBadge(pullRequests)}
      environmentId={EnvironmentId.make("environment-1")}
      projectId={null}
      pullRequests={pullRequests}
      number={13152}
      url="https://github.com/example/repo/pull/13152"
      status={null}
      onOpenList={onOpenList}
      onOpenPullRequest={() => undefined}
    />,
  );
  await expect
    .element(screen.getByRole("link", { name: "PR #13152, status pending" }))
    .toHaveAttribute("href", "https://github.com/example/repo/pull/13152");
  const count = screen.getByRole("button");
  await expect.element(count).toHaveTextContent("+2");
  await count.click();
  expect(onOpenList).toHaveBeenCalledOnce();
});
