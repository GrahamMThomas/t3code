import * as Effect from "effect/Effect";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as SourceControlHost from "@t3tools/source-control-core/server/SourceControlHost";

type ForgejoProcess = SourceControlHost.SourceControlHost["Service"]["process"];

const FORGEJO_COMMANDS: ReadonlySet<string> = new Set(["fj", "gt"]);
const PACKAGE_BIN = /[\\/]node_modules[\\/]\.bin[\\/]?$/u;

/**
 * The PATH override that hides package bins. Package runners put their project's bins first,
 * where `gt` can be an npm package's.
 */
export function pathWithoutPackageBins(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
): NodeJS.ProcessEnv {
  const delimiter = platform === "win32" ? ";" : ":";
  return Object.fromEntries(
    Object.entries(env)
      .filter(([name]) => (platform === "win32" ? name.toUpperCase() : name) === "PATH")
      .map(([name, value]) => [
        name,
        value
          ?.split(delimiter)
          .filter((directory) => !PACKAGE_BIN.test(directory))
          .join(delimiter),
      ]),
  );
}

/** The host's process runner, resolving Forgejo CLIs only from where a user installs them. */
export const make = Effect.gen(function* () {
  const { process } = yield* SourceControlHost.SourceControlHost;
  const platform = yield* HostProcess.Platform;
  const environment = yield* HostProcess.Environment;
  const pathOverride = pathWithoutPackageBins(environment, platform);
  const run: ForgejoProcess["run"] = (input) =>
    process.run(
      FORGEJO_COMMANDS.has(input.command)
        ? { ...input, env: { ...pathOverride, ...input.env } }
        : input,
    );
  return { run } satisfies ForgejoProcess;
});
