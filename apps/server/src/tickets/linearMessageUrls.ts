import type {
  LinearTicketRef,
  OrchestrationV2ConversationMessage,
  TicketLinkSettings,
} from "@t3tools/contracts";
import { parseLinearIssueUrl } from "@t3tools/contracts";

const LINEAR_ISSUE_URL = /https:\/\/linear\.app\/([^/\s]+)\/issue\/[A-Za-z0-9]+-[0-9]+/g;

/** Only text the user typed links: server notices, agent briefs and replies never do. */
export function isTypedByUser(
  message: Pick<OrchestrationV2ConversationMessage, "role" | "createdBy" | "streaming">,
): boolean {
  return message.role === "user" && message.createdBy === "user" && !message.streaming;
}

/** Linear issues in the configured workspace that the text links to, once each. */
export function linearIssuesInText(
  text: string,
  settings: Pick<TicketLinkSettings, "linearWorkspace">,
): ReadonlyArray<LinearTicketRef> {
  const workspace = settings.linearWorkspace.toLowerCase();
  if (workspace === "") return [];
  const issues = new Map<string, LinearTicketRef>();
  for (const match of text.matchAll(LINEAR_ISSUE_URL)) {
    if (match[1]?.toLowerCase() !== workspace) continue;
    const issue = parseLinearIssueUrl(match[0]);
    if (issue === null || issues.has(issue.key)) continue;
    issues.set(issue.key, {
      ...issue,
      url: `https://linear.app/${encodeURIComponent(settings.linearWorkspace)}/issue/${issue.key}`,
    });
  }
  return [...issues.values()];
}
