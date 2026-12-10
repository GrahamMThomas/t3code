import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as TestSourceControlHost from "@t3tools/source-control-testing/TestSourceControlHost";
import * as ForgejoProcess from "./forgejoProcess.ts";

it("drops package bins from a Windows PATH", () => {
  assert.deepStrictEqual(
    ForgejoProcess.pathWithoutPackageBins(
      { Path: String.raw`C:\app\node_modules\.bin;C:\Tools`, HOME: "x" },
      "win32",
    ),
    { Path: String.raw`C:\Tools` },
  );
});

it.effect("hides package bins from the Forgejo CLIs and no other command", () => {
  const paths = new Map<string, string | undefined>();
  return Effect.gen(function* () {
    const process = yield* ForgejoProcess.make;
    yield* Effect.forEach(["gt", "fj", "git"], (command) =>
      process.run({ operation: "test", command, args: [], cwd: "/repo" }),
    );
    assert.deepStrictEqual(
      [...paths],
      [
        ["gt", "/usr/local/bin:/usr/bin"],
        ["fj", "/usr/local/bin:/usr/bin"],
        ["git", undefined],
      ],
    );
  }).pipe(
    Effect.provide(
      TestSourceControlHost.layer({
        process: {
          run: (input) => {
            paths.set(input.command, input.env?.PATH);
            return Effect.succeed(TestSourceControlHost.processOutput(""));
          },
        },
      }),
    ),
    Effect.provideService(HostProcess.Platform, "linux"),
    Effect.provideService(HostProcess.Environment, {
      PATH: "/repo/node_modules/.bin:/usr/local/bin:/repo/apps/web/node_modules/.bin/:/usr/bin",
    }),
  );
});
