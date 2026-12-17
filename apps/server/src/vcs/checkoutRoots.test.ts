// oxlint-disable effecttsgo/node-builtin-import -- Fixtures drive git directly.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";

import { resolveWorkingCheckout } from "./checkoutRoots.ts";

const git = (cwd: string, args: ReadonlyArray<string>) =>
  NodeChildProcess.execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
  });

const makeRepo = (dir: string) => {
  NodeFS.mkdirSync(NodePath.join(dir, "apps", "web"), { recursive: true });
  git(dir, ["init", "-q", "-b", "main"]);
  NodeFS.writeFileSync(NodePath.join(dir, "README.md"), "# test\n");
  git(dir, ["add", "."]);
  git(dir, ["-c", "user.name=T", "-c", "user.email=t@t", "commit", "-qm", "init"]);
};

const setup = Effect.gen(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const root = yield* fileSystem.makeTempDirectoryScoped({ prefix: "checkout-roots-" });
  const main = NodePath.join(root, "main");
  const slot = NodePath.join(root, "slots", "1", "repo");
  const other = NodePath.join(root, "other");
  const plain = NodePath.join(root, "plain");
  NodeFS.mkdirSync(main);
  makeRepo(main);
  git(main, ["worktree", "add", "-q", "-b", "agent/x", slot]);
  NodeFS.mkdirSync(NodePath.join(slot, "apps", "web"), { recursive: true });
  NodeFS.mkdirSync(other);
  makeRepo(other);
  NodeFS.mkdirSync(plain);
  return { main, slot, other, plain };
});

describe("resolveWorkingCheckout", () => {
  it.effect("returns the root of any checkout of the launch folder's repository", () =>
    Effect.gen(function* () {
      const { main, slot } = yield* setup;
      assert.strictEqual(yield* resolveWorkingCheckout({ cwd: slot, launchCwd: main }), slot);
      assert.strictEqual(
        yield* resolveWorkingCheckout({ cwd: NodePath.join(slot, "apps", "web"), launchCwd: main }),
        slot,
      );
      assert.strictEqual(yield* resolveWorkingCheckout({ cwd: main, launchCwd: slot }), main);
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );

  it.effect("returns null outside the launch folder's repository", () =>
    Effect.gen(function* () {
      const { main, other, plain } = yield* setup;
      assert.isNull(yield* resolveWorkingCheckout({ cwd: other, launchCwd: main }));
      assert.isNull(yield* resolveWorkingCheckout({ cwd: plain, launchCwd: main }));
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );
});
