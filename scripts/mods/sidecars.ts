import * as NodeOS from "node:os";

import * as HostProcess from "@t3tools/shared/HostProcess";

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import { ChildProcess } from "effect/process";

/** A process of Graham's that lives as long as `vp run dev`, outside T3 itself. */
interface Sidecar {
  readonly name: string;
  readonly command: string;
  /** Arguments that go before the script, such as a launcher's flags. */
  readonly commandArgs: ReadonlyArray<string>;
  readonly script: string;
  readonly args: ReadonlyArray<string>;
  /** Files the sidecar cannot start without, besides its script. */
  readonly requires: ReadonlyArray<string>;
  /** Programs the sidecar runs, besides its command, that must be on PATH. */
  readonly requiresCommands: ReadonlyArray<string>;
}

interface HarbordNeeds {
  /** Relative to the home folder, or absolute. */
  readonly files: ReadonlyArray<string>;
  readonly commands: ReadonlyArray<string>;
}

// Lab mode reads its secrets from system-bootstrap's SOPS file; the Docker Forgejo posts webhooks instead.
const harbordNeeds = (env: NodeJS.ProcessEnv): HarbordNeeds =>
  env.LOCAL_REVIEW_FORGEJO === "lab"
    ? {
        files: [env.SOPS_AGE_KEY_FILE ?? ".ssh/sops_age_gkeys.txt"],
        commands: ["sops"],
      }
    : { files: [".ssh/forgejo-webhook-secret"], commands: [] };

const sidecars = Effect.fn("Sidecars.sidecars")(function* (env: NodeJS.ProcessEnv) {
  const path = yield* Path.Path;
  const bootstrap = path.join(NodeOS.homedir(), "repos/system-bootstrap");
  const harbordProject = path.join(bootstrap, "agentic_workflow/harbord");
  const needs = harbordNeeds(env);
  // harbord is a uv project: `uv run` installs its libraries before it starts.
  const harbord: Sidecar = {
    name: "harbord",
    command: "uv",
    commandArgs: ["run", "--project", harbordProject],
    script: path.join(harbordProject, "harbord.py"),
    args: [],
    requires: needs.files.map((file) => path.resolve(NodeOS.homedir(), file)),
    requiresCommands: needs.commands,
  };
  const t3Sync: Sidecar = {
    name: "t3-sync",
    command: "python3",
    commandArgs: [],
    script: path.join(bootstrap, "t3/sync.py"),
    args: ["watch"],
    requires: [],
    requiresCommands: [],
  };
  return [harbord, t3Sync];
});

const firstMissingFile = Effect.fn("Sidecars.firstMissingFile")(function* (
  files: ReadonlyArray<string>,
) {
  const fs = yield* FileSystem.FileSystem;
  for (const file of files) {
    const exists = yield* fs.exists(file).pipe(Effect.orElseSucceed(() => false));
    if (!exists) return file;
  }
  return undefined;
});

// The lookup the spawning shell does, so a missing launcher skips the sidecar instead of crash-looping it.
const commandOnPath = Effect.fn("Sidecars.commandOnPath")(function* (
  command: string,
  env: NodeJS.ProcessEnv,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const windows = (yield* HostProcess.Platform) === "win32";
  const extensions = windows ? ["", ...(env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";")] : [""];
  const dirs = (env.PATH ?? env.Path ?? "").split(windows ? ";" : ":").filter((dir) => dir !== "");
  for (const dir of dirs) {
    for (const extension of extensions) {
      const found = yield* fs
        .exists(path.join(dir, command + extension))
        .pipe(Effect.orElseSucceed(() => false));
      if (found) return true;
    }
  }
  return false;
});

const installedSidecars = Effect.fn("Sidecars.installedSidecars")(function* (
  env: NodeJS.ProcessEnv,
) {
  const list = yield* sidecars(env);
  return yield* Effect.filter(list, (sidecar) =>
    Effect.gen(function* () {
      for (const command of [sidecar.command, ...sidecar.requiresCommands]) {
        if (yield* commandOnPath(command, env)) continue;
        yield* Effect.logInfo(
          `[dev-runner] sidecar ${sidecar.name} skipped: ${command} is not on PATH`,
        );
        return false;
      }
      const missing = yield* firstMissingFile([sidecar.script, ...sidecar.requires]);
      if (missing === undefined) return true;
      yield* Effect.logInfo(`[dev-runner] sidecar ${sidecar.name} skipped: ${missing} not found`);
      return false;
    }),
  );
});

const RESTART_BACKOFF = Schedule.min([
  Schedule.exponential("1 second"),
  Schedule.spaced("30 seconds"),
]);

class SidecarExitedError extends Schema.TaggedError<SidecarExitedError>()("SidecarExitedError", {
  sidecar: Schema.String,
  exitCode: Schema.Number,
}) {}

// Through a shell so version-manager shims resolve as in a terminal; pyenv-win's are .bat files.
const quoted = (arg: string): string => `"${arg}"`;

const shellCommand = (sidecar: Sidecar): string =>
  [
    sidecar.command,
    ...sidecar.commandArgs.map(quoted),
    quoted(sidecar.script),
    ...sidecar.args,
  ].join(" ");

const runOnce = (sidecar: Sidecar, env: NodeJS.ProcessEnv) =>
  Effect.scoped(
    Effect.gen(function* () {
      const child = yield* ChildProcess.make(shellCommand(sidecar), [], {
        shell: true,
        stdin: "ignore",
        stdout: "inherit",
        stderr: "inherit",
        env,
        extendEnv: false,
        detached: false,
        forceKillAfter: "1500 millis",
      });
      const exitCode = yield* child.exitCode;
      return yield* new SidecarExitedError({ sidecar: sidecar.name, exitCode: Number(exitCode) });
    }),
  );

const supervise = (sidecar: Sidecar, env: NodeJS.ProcessEnv) =>
  runOnce(sidecar, env).pipe(
    Effect.tapError((error) =>
      Effect.logWarning(
        `[dev-runner] sidecar ${sidecar.name} stopped, restarting: ${error.message}`,
      ),
    ),
    // oxlint-disable-next-line t3code/no-unbounded-retry -- supervisor: a sidecar restarts with capped backoff until the dev runner's scope closes
    Effect.retry(RESTART_BACKOFF),
  );

/** Runs every sidecar until the dev runner's scope closes, restarting each one that exits. */
export const runSidecars = (env: NodeJS.ProcessEnv) =>
  Effect.flatMap(installedSidecars(env), (list) =>
    Effect.forEach(list, (sidecar) => supervise(sidecar, env), {
      concurrency: "unbounded",
      discard: true,
    }),
  );
