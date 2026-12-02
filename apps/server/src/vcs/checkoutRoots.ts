import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

/** The nearest folder at or above `cwd` that holds a `.git` entry. Untraced: callers own the span. */
export const findRepositoryRoot = Effect.fnUntraced(function* (
  cwd: string,
): Effect.fn.Return<string | undefined, never, FileSystem.FileSystem | Path.Path> {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  let current = path.resolve(cwd);
  while (true) {
    const isRoot = yield* fileSystem
      .exists(path.join(current, ".git"))
      .pipe(Effect.orElseSucceed(() => false));
    if (isRoot) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return undefined;
    }
    current = parent;
  }
});

// A linked worktree's `.git` file points at <common>/worktrees/<name>, whose `commondir` leads
// back to <common>; every checkout of one repository shares that folder.
const gitCommonDir = Effect.fnUntraced(function* (
  checkoutRoot: string,
): Effect.fn.Return<string | undefined, never, FileSystem.FileSystem | Path.Path> {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const dotGit = path.join(checkoutRoot, ".git");
  const pointer = yield* fileSystem.readFileString(dotGit).pipe(Effect.orElseSucceed(() => null));
  const gitDir =
    pointer === null
      ? dotGit
      : path.resolve(checkoutRoot, /^gitdir:\s*(.+)$/m.exec(pointer)?.[1]?.trim() ?? dotGit);
  const commonDir = yield* fileSystem
    .readFileString(path.join(gitDir, "commondir"))
    .pipe(Effect.orElseSucceed(() => ""));
  const common = commonDir.trim().length === 0 ? gitDir : path.resolve(gitDir, commonDir.trim());
  return yield* fileSystem.realPath(common).pipe(Effect.orElseSucceed(() => undefined));
});

/**
 * The root of the checkout holding `cwd` when it is a checkout of the same repository as
 * `launchCwd` (main checkout or linked worktree); otherwise null.
 */
export const resolveWorkingCheckout = Effect.fn("resolveWorkingCheckout")(function* (input: {
  readonly cwd: string;
  readonly launchCwd: string;
}): Effect.fn.Return<string | null, never, FileSystem.FileSystem | Path.Path> {
  const root = yield* findRepositoryRoot(input.cwd);
  const launchRoot = yield* findRepositoryRoot(input.launchCwd);
  if (root === undefined || launchRoot === undefined) return null;
  const common = yield* gitCommonDir(root);
  if (common === undefined || common !== (yield* gitCommonDir(launchRoot))) return null;
  return root;
});
