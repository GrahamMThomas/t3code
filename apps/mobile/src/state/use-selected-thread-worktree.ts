import { resolveLiveCheckout } from "@t3tools/shared/workingCheckout";

import { useSelectedThreadWorktreePath } from "./use-thread-detail";
import { useThreadSelection } from "./use-thread-selection";
import { resolvePreferredThreadWorktreePath } from "../features/terminal/terminalLaunchContext";

export function useSelectedThreadWorktree() {
  const { selectedThread, selectedThreadProject } = useThreadSelection();
  const detailWorktreePath = useSelectedThreadWorktreePath();

  const selectedThreadWorktreePath = resolvePreferredThreadWorktreePath({
    threadShellWorktreePath: selectedThread?.worktreePath ?? null,
    threadDetailWorktreePath: detailWorktreePath,
  });
  const liveCheckout = resolveLiveCheckout({
    thread: {
      worktreePath: selectedThreadWorktreePath,
      workingCheckoutPath: selectedThread?.workingCheckoutPath ?? null,
    },
    project: selectedThreadProject,
  });

  return {
    selectedThreadWorktreePath,
    selectedThreadCwd: selectedThreadWorktreePath ?? selectedThreadProject?.workspaceRoot ?? null,
    /** Where git status, actions and review read: the agent's working checkout when known. */
    liveGitCwd: liveCheckout.cwd,
    liveCheckoutLocation: liveCheckout.location,
    liveCheckoutFollowsAgent: liveCheckout.followsAgent,
  };
}
