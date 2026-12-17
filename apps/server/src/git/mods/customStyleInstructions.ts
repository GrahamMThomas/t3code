import type { SourceControlWritingStyleSettings } from "@t3tools/contracts";
import { expandHomePath } from "@t3tools/provider-core/server/pathExpansion";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as ByteSize from "effect/ByteSize";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

type CustomStyle = Pick<
  SourceControlWritingStyleSettings,
  "customInstructions" | "commitInstructionsFile" | "changeRequestInstructionsFile"
>;

interface CustomStyleInstructions {
  readonly commitInstructions?: string;
  readonly changeRequestInstructions?: string;
}

/** Custom-mode instructions: a rules file named in settings wins over the inline text. */
export const makeCustomStyleInstructionsReader = Effect.gen(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const homeDirectory = yield* HostProcess.HomeDirectory;

  const readInstructionFile = Effect.fn("GitManager.readInstructionFile")(function* (
    instructionPath: string,
  ) {
    const info = yield* fileSystem.stat(instructionPath);
    if (info.type !== "File" || info.size > ByteSize.bytes(20_000)) {
      return "";
    }
    return (yield* fileSystem.readFileString(instructionPath)).trim();
  });

  const readConfiguredInstructionFile = Effect.fn("GitManager.readConfiguredInstructionFile")(
    function* (setting: string) {
      if (!setting) return "";
      const instructionPath = expandHomePath(setting, homeDirectory);
      if (!path.isAbsolute(instructionPath)) {
        yield* Effect.logWarning("Writing style rules file must be an absolute path.", {
          path: setting,
        });
        return "";
      }
      return yield* readInstructionFile(instructionPath).pipe(
        Effect.tapError((cause) =>
          Effect.logWarning("Could not read writing style rules file.", { path: setting, cause }),
        ),
        Effect.orElseSucceed(() => ""),
      );
    },
  );

  return Effect.fn("GitManager.readCustomStyleInstructions")(function* (
    style: CustomStyle,
  ): Effect.fn.Return<CustomStyleInstructions> {
    const commitInstructions =
      (yield* readConfiguredInstructionFile(style.commitInstructionsFile)) ||
      style.customInstructions;
    const changeRequestInstructions =
      (yield* readConfiguredInstructionFile(style.changeRequestInstructionsFile)) ||
      style.customInstructions;
    return {
      ...(commitInstructions ? { commitInstructions } : {}),
      ...(changeRequestInstructions ? { changeRequestInstructions } : {}),
    };
  });
});
