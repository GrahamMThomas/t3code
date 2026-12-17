import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as HostProcess from "@t3tools/shared/HostProcess";

import { discoverClaudeSkills as discoverSkills } from "./ClaudeSkills.ts";

// Windows makes the managed directory fixture-controlled without reading host policy or skills.
const discoverClaudeSkills = (
  ...[config, cwd, environment = {}]: Parameters<typeof discoverSkills>
) =>
  discoverSkills(config, cwd, environment).pipe(
    Effect.provideService(HostProcess.Platform, "win32"),
  );

const writeSkill = Effect.fn(function* (
  skillsDir: string,
  directoryName: string,
  contents: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const skillDir = path.join(skillsDir, directoryName);
  yield* fs.makeDirectory(skillDir, { recursive: true });
  yield* fs.writeFileString(path.join(skillDir, "SKILL.md"), contents);
});

it.layer(NodeServices.layer)("discoverClaudeSkills plugin folders", (it) => {
  it.effect("discovers plugin folders inside .claude/skills below installed namesakes", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const workspace = yield* fs.makeTempDirectoryScoped({ prefix: "t3-claude-skills-" });
      const configDir = path.join(workspace, "config");
      const writePlugin = Effect.fn(function* (
        pluginPath: string,
        manifest: object,
        skill: string,
      ) {
        yield* fs.makeDirectory(path.join(pluginPath, ".claude-plugin"), { recursive: true });
        yield* fs.writeFileString(
          path.join(pluginPath, ".claude-plugin", "plugin.json"),
          JSON.stringify(manifest),
        );
        yield* writeSkill(path.join(pluginPath, "skills"), skill, "# Skill");
      });
      const userSkills = path.join(configDir, "skills");
      yield* writePlugin(path.join(userSkills, "personal"), { name: "mine" }, "openpr");
      yield* writePlugin(path.join(userSkills, "unnamed"), {}, "lint");
      yield* writePlugin(path.join(userSkills, "acme-copy"), { name: "acme" }, "shadowed");
      yield* writePlugin(path.join(userSkills, "muted"), { name: "muted" }, "hidden");
      yield* writePlugin(path.join(userSkills, "quiet"), { defaultEnabled: false }, "hush");
      yield* writeSkill(userSkills, "plain", "# Plain");
      yield* writePlugin(path.join(workspace, ".claude", "skills", "team"), {}, "deploy");
      const installed = path.join(workspace, "installed-acme");
      yield* writeSkill(path.join(installed, "skills"), "qa", "# QA");
      yield* fs.makeDirectory(path.join(configDir, "plugins"), { recursive: true });
      yield* fs.writeFileString(
        path.join(configDir, "plugins", "installed_plugins.json"),
        JSON.stringify({ plugins: { "acme@shop": [{ scope: "user", installPath: installed }] } }),
      );
      yield* fs.writeFileString(
        path.join(configDir, "settings.json"),
        JSON.stringify({ enabledPlugins: { "acme@shop": true, "muted@skills-dir": false } }),
      );

      const skills = yield* discoverClaudeSkills({ homePath: configDir }, workspace);
      assert.deepEqual(
        skills.map(({ name, scope }) => ({ name, scope })),
        [
          { name: "acme:qa", scope: "user" },
          { name: "mine:openpr", scope: "user" },
          { name: "plain", scope: "user" },
          { name: "team:deploy", scope: "project" },
          { name: "unnamed:lint", scope: "user" },
        ],
      );
    }),
  );
});
