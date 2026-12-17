import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import {
  type ClaudeSkillRoot,
  type ClaudeSkillScope,
  pluginNameKey,
  pluginSkillRoots,
  readPluginManifest,
} from "../ClaudeSkills.ts";

export type SkillsDirectory = { readonly directory: string; readonly scope: ClaudeSkillScope };

/** The user and project `.claude/skills/` folders, which can also hold plugin folders. */
export const claudeSkillsDirectories = (
  path: Path.Path,
  configDirPath: string,
  cwd: string | undefined,
): ReadonlyArray<SkillsDirectory> => [
  { directory: path.join(configDirPath, "skills"), scope: "user" },
  ...(cwd ? [{ directory: path.join(cwd, ".claude", "skills"), scope: "project" as const }] : []),
];

/**
 * Manifest-bearing plugin folders Claude Code auto-loads from `.claude/skills/` as
 * `<name>@skills-dir`. Inline and installed plugins of the same name win, so they come in claimed.
 */
export const discoverSkillsDirPluginSkillRoots = Effect.fn("discoverSkillsDirPluginSkillRoots")(
  function* (
    skillsDirectories: ReadonlyArray<SkillsDirectory>,
    claimedPluginNames: ReadonlySet<string>,
    enabledPlugins: ReadonlyMap<string, boolean>,
    managedPluginNames: ReadonlySet<string>,
  ) {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const roots: Array<ClaudeSkillRoot> = [];
    const names = new Set<string>();
    for (const { directory, scope } of skillsDirectories) {
      const children = yield* fileSystem
        .readDirectory(directory)
        .pipe(Effect.orElseSucceed((): ReadonlyArray<string> => []));
      for (const child of [...children].sort()) {
        const pluginPath = path.join(directory, child);
        const manifest = yield* readPluginManifest(pluginPath);
        if (manifest === undefined) continue;
        const prefix = manifest.name ?? child;
        const key = pluginNameKey(prefix);
        if (claimedPluginNames.has(key) || names.has(key) || managedPluginNames.has(key)) continue;
        const setting = enabledPlugins.get(`${prefix}@skills-dir`);
        if (setting === false || (setting === undefined && manifest.defaultEnabled === false)) {
          continue;
        }
        names.add(key);
        roots.push(...(yield* pluginSkillRoots(pluginPath, scope, prefix, manifest)));
      }
    }
    return { roots, names };
  },
);
