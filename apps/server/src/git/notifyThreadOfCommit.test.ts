import {
  CommandId,
  type GitRunStackedActionResult,
  ProjectId,
  ProviderInstanceId,
  ThreadId,
} from "@t3tools/contracts";
import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as McpToolkitSupport from "../../testkit/McpToolkitSupport.ts";
import {
  type PullRequestTestThread,
  v2PullRequestThread,
} from "../../testkit/PullRequestFixtures.ts";
import * as ThreadManagementService from "../orchestration-v2/ThreadManagementService.ts";
import { commitNoticeText, notifyThreadOfCommit } from "./notifyThreadOfCommit.ts";

const THREAD_ID = ThreadId.make("thread-1");
const PROJECT_ID = ProjectId.make("project-1");
const SHA = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2";

const thread: PullRequestTestThread = {
  id: THREAD_ID,
  projectId: PROJECT_ID,
  title: "Thread",
  modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5" },
  runtimeMode: "full-access",
  interactionMode: "default",
  branch: null,
  worktreePath: null,
  pullRequests: [],
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-20T00:00:00.000Z",
  archivedAt: null,
  settledOverride: null,
  settledAt: null,
  latestUserMessageAt: "2026-08-20T00:00:00.000Z",
};

type NoticeResult = Pick<GitRunStackedActionResult, "branch" | "commit" | "push">;

const committed: NoticeResult["commit"] = {
  status: "created",
  commitSha: SHA,
  subject: "fix(web): stop the spinner",
};
const pushed: NoticeResult["push"] = {
  status: "pushed",
  branch: "feature/spinner",
  upstreamBranch: "origin/feature/spinner",
};
const notPushed: NoticeResult["push"] = { status: "skipped_not_requested" };
const noBranch: NoticeResult["branch"] = { status: "skipped_not_requested" };

describe("commitNoticeText", () => {
  it("names the commit, branch, subject, and upstream after a commit and push", () => {
    expect(commitNoticeText({ branch: noBranch, commit: committed, push: pushed })).toContain(
      `The user committed ${SHA} on feature/spinner: "fix(web): stop the spinner". Pushed to origin/feature/spinner.`,
    );
  });

  it("says the commit is not pushed after a commit-only action", () => {
    expect(commitNoticeText({ branch: noBranch, commit: committed, push: notPushed })).toContain(
      `The user committed ${SHA}: "fix(web): stop the spinner". Not pushed.`,
    );
  });

  it("uses a new feature branch's name when nothing was pushed", () => {
    expect(
      commitNoticeText({
        branch: { status: "created", name: "feature/new" },
        commit: committed,
        push: notPushed,
      }),
    ).toContain(`committed ${SHA} on feature/new:`);
  });

  it("is null when the action made no commit", () => {
    expect(
      commitNoticeText({
        branch: noBranch,
        commit: { status: "skipped_no_changes" },
        push: pushed,
      }),
    ).toBeNull();
  });
});

const layerBase = McpToolkitSupport.makeMcpTestBaseLayer({
  prefix: "t3-commit-notice-test-",
  name: "commit-notice-test",
});

it.layer(layerBase)("notifyThreadOfCommit", (it) => {
  const notify = (result: NoticeResult, target: PullRequestTestThread = thread) => {
    const sent: Array<ThreadManagementService.ThreadManagementSendInput> = [];
    const layer = Layer.effect(
      ThreadManagementService.ThreadManagementService,
      Effect.map(ThreadManagementService.ThreadManagementService, (real) =>
        ThreadManagementService.ThreadManagementService.of({
          ...real,
          getThreadShell: () => Effect.succeed(v2PullRequestThread(target)),
          // Failing after recording also proves the notice never fails the git action.
          sendToThread: (input) => {
            sent.push(input);
            return Effect.fail(
              new ThreadManagementService.ThreadManagementNoSteerableRunError({
                threadId: input.threadId,
                mode: "steer",
              }),
            );
          },
        }),
      ),
    );
    return notifyThreadOfCommit({
      threadId: THREAD_ID,
      result,
      commandId: Effect.succeed(CommandId.make("server:commit-notice:test")),
    }).pipe(Effect.provide(layer), Effect.as(sent));
  };

  it.effect("queues the notice as a server message on the thread", () =>
    Effect.gen(function* () {
      const sent = yield* notify({ branch: noBranch, commit: committed, push: pushed });
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({
        projectId: PROJECT_ID,
        threadId: THREAD_ID,
        mode: "queue",
        createdBy: "system",
        creationSource: "server",
        attachments: [],
      });
      expect(sent[0]?.text).toContain(SHA);
    }),
  );

  it.effect("sends nothing when the action made no commit", () =>
    Effect.gen(function* () {
      const sent = yield* notify({
        branch: noBranch,
        commit: { status: "skipped_no_changes" },
        push: pushed,
      });
      expect(sent).toHaveLength(0);
    }),
  );

  it.effect("sends nothing to a thread the user settled", () =>
    Effect.gen(function* () {
      const sent = yield* notify(
        { branch: noBranch, commit: committed, push: pushed },
        { ...thread, settledOverride: "settled", settledAt: "2026-08-21T00:00:00.000Z" },
      );
      expect(sent).toHaveLength(0);
    }),
  );
});
