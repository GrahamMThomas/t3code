import type { PullRequestListLine } from "@t3tools/client-runtime/thread-pull-requests";

import { repositoryCode } from "../repositoryCode";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

/** Whether the listed pull requests come from more than one repository. */
export function spansRepositories(
  chains: ReadonlyArray<ReadonlyArray<PullRequestListLine>>,
): boolean {
  return new Set(chains.flatMap((lines) => lines.map((line) => line.link.repository))).size > 1;
}

export function RepositoryCodeChip({ repository }: { repository: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="shrink-0 rounded-sm bg-muted px-1 font-mono text-3xs text-muted-foreground" />
        }
      >
        {repositoryCode(repository)}
      </TooltipTrigger>
      <TooltipPopup>{repository}</TooltipPopup>
    </Tooltip>
  );
}
