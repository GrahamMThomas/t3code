export type WorkingCheckoutLocation =
  | { readonly kind: "checkout" }
  | { readonly kind: "worktree"; readonly slot: number | null };

export interface LiveCheckout {
  /** The folder live git surfaces read and act on. */
  readonly cwd: string | null;
  /** Null when the thread's agent has not reported a working checkout. */
  readonly location: WorkingCheckoutLocation | null;
  /** The agent works outside the thread's own folder, so the thread must not rewrite it. */
  readonly followsAgent: boolean;
}

export interface LiveCheckoutThread {
  readonly worktreePath: string | null;
  readonly workingCheckoutPath?: string | null | undefined;
}

export interface LiveCheckoutProject {
  readonly workspaceRoot: string;
  readonly repositoryIdentity?: { readonly rootPath?: string | undefined } | null | undefined;
}

const TREEHOUSE_SLOT = /[\\/]\.treehouse[\\/][^\\/]+[\\/](\d+)(?:[\\/]|$)/;

function trimTrailingSeparators(path: string): string {
  return path.length > 1 ? path.replace(/[\\/]+$/, "") : path;
}

function samePath(left: string, right: string): boolean {
  return trimTrailingSeparators(left) === trimTrailingSeparators(right);
}

function treehouseSlot(path: string): number | null {
  const match = TREEHOUSE_SLOT.exec(path);
  return match?.[1] === undefined ? null : Number(match[1]);
}

/**
 * Where a thread's live git view points: the agent's working checkout when known,
 * else the thread's own folder.
 */
export function resolveLiveCheckout(input: {
  readonly thread: LiveCheckoutThread | null | undefined;
  readonly project: LiveCheckoutProject | null | undefined;
}): LiveCheckout {
  const worktreePath = input.thread?.worktreePath ?? null;
  const threadCwd = worktreePath ?? input.project?.workspaceRoot ?? null;
  const workingCheckoutPath = input.thread?.workingCheckoutPath ?? null;
  if (workingCheckoutPath === null) {
    return { cwd: threadCwd, location: null, followsAgent: false };
  }
  const mainCheckoutRoot =
    input.project?.repositoryIdentity?.rootPath ?? input.project?.workspaceRoot ?? null;
  const isMainCheckout =
    mainCheckoutRoot !== null && samePath(workingCheckoutPath, mainCheckoutRoot);
  const ownCheckoutRoot = worktreePath ?? mainCheckoutRoot;
  return {
    cwd: workingCheckoutPath,
    location: isMainCheckout
      ? { kind: "checkout" }
      : { kind: "worktree", slot: treehouseSlot(workingCheckoutPath) },
    followsAgent: ownCheckoutRoot === null || !samePath(workingCheckoutPath, ownCheckoutRoot),
  };
}
