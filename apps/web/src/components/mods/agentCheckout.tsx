import {
  type LiveCheckoutProject,
  type LiveCheckoutThread,
  resolveLiveCheckout,
} from "@t3tools/shared/workingCheckout";
import { workingCheckoutLabel } from "@t3tools/shared/workingCheckoutCopy";
import { useGT, useMessages } from "gt-react";
import { FolderGit2Icon } from "lucide-react";

import { cn } from "~/lib/utils";

import {
  THREAD_DETAILS_PANEL_ICON_CLASS,
  THREAD_DETAILS_PANEL_LOCKED_ROW_CLASS,
} from "../chat/threadDetailsPanelStyles";

export interface AgentCheckout {
  /** The agent's reported working checkout, or null to use the thread's own folder. */
  readonly cwd: string | null;
  /** Switching here would move the agent's checkout and rewrite the thread's own branch. */
  readonly locksBranch: boolean;
  readonly label: string | null;
  readonly notice: string | null;
  readonly triggerAriaLabel: (branch: string) => string | null;
}

/** Where the thread's agent is working, when it works outside the thread's own folder. */
export function useAgentCheckout(input: {
  readonly disabled: boolean;
  readonly thread: LiveCheckoutThread | null | undefined;
  readonly project: LiveCheckoutProject | null | undefined;
}): AgentCheckout {
  const gt = useGT();
  const messages = useMessages();
  const checkout = input.disabled
    ? null
    : resolveLiveCheckout({ thread: input.thread, project: input.project });
  const location = checkout?.location ?? null;
  const locksBranch = checkout?.followsAgent === true;
  const label = location === null ? null : workingCheckoutLabel(location, messages);
  return {
    cwd: location === null ? null : (checkout?.cwd ?? null),
    locksBranch,
    label,
    notice: locksBranch
      ? gt`This is where the agent is working, so its branch can't be switched from here.`
      : null,
    triggerAriaLabel: (branch) =>
      label === null ? null : gt`Branch: ${{ branch }} in ${{ checkout: label }}`,
  };
}

export function AgentCheckoutPanelRow({ label }: { label: string | null }) {
  if (label === null) return null;
  return (
    <div
      aria-hidden
      className={cn(
        THREAD_DETAILS_PANEL_LOCKED_ROW_CLASS,
        "flex items-center text-muted-foreground",
      )}
    >
      <FolderGit2Icon className={cn("size-3 shrink-0", THREAD_DETAILS_PANEL_ICON_CLASS)} />
      <span className="truncate">{label}</span>
    </div>
  );
}

export function AgentCheckoutTriggerLabel({ label }: { label: string | null }) {
  if (label === null) return null;
  return (
    <span aria-hidden className="shrink-0 text-muted-foreground">
      {label}
    </span>
  );
}
