import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId, ThreadTicketLink } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { TicketIcon } from "lucide-react";

import { threadEnvironment } from "~/state/threads";
import { useAtomCommand } from "~/state/use-atom-command";

import { type CommandPaletteActionItem, ITEM_ICON_CLASS } from "../CommandPalette.logic";
import { openLinkTicketDialog } from "../tickets/LinkTicketDialog";
import { threadTicketLabel } from "../tickets/ThreadTicketChips";

interface TicketedThread {
  readonly environmentId: EnvironmentId;
  readonly id: ThreadId;
  readonly tickets: ReadonlyArray<ThreadTicketLink>;
}

/** Command palette rows that link a ticket to the active thread or unlink one. */
export function useThreadTicketPaletteActions(
  activeThread: TicketedThread | null | undefined,
): ReadonlyArray<CommandPaletteActionItem> {
  const gt = useGT();
  const unlinkThreadTicket = useAtomCommand(threadEnvironment.unlinkTicket, {
    reportFailure: true,
  });
  if (activeThread == null) return [];
  const threadRef = scopeThreadRef(activeThread.environmentId, activeThread.id);
  const linkItem: CommandPaletteActionItem = {
    kind: "action",
    value: "action:link-ticket",
    searchTerms: ["link", "ticket", "linear", "issue", "bd", "beads"],
    title: gt`Link ticket to thread`,
    icon: <TicketIcon className={ITEM_ICON_CLASS} />,
    run: async () => {
      openLinkTicketDialog(threadRef);
    },
  };
  const unlinkItems = activeThread.tickets.map((link): CommandPaletteActionItem => {
    const { source: _source, linkedAt: _linkedAt, ...ticket } = link;
    const label = threadTicketLabel(link);
    return {
      kind: "action",
      value: `action:unlink-ticket:${link.tracker}:${label}`,
      searchTerms: ["unlink", "remove", "ticket", label],
      title: gt`Unlink ${{ label }}`,
      icon: <TicketIcon className={ITEM_ICON_CLASS} />,
      run: async () => {
        await unlinkThreadTicket({
          environmentId: threadRef.environmentId,
          input: { threadId: threadRef.threadId, ticket },
        });
      },
    };
  });
  return [linkItem, ...unlinkItems];
}
