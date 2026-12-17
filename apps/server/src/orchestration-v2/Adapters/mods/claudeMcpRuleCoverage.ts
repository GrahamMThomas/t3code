import { claudeMcpToolName, claudeMcpToolNamePart } from "@t3tools/shared/mcpApp";

import type { ClaudePermissionRule } from "../ClaudeAdapterSupport.ts";

function claudeRuleGlobMatches(pattern: string, name: string): boolean {
  const source = pattern
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}$`).test(name);
}

/**
 * A rule may cover a tool when it is the tool's name, a `__` prefix of it (server-wide), a glob
 * matching it, or ends in its tool part (the same tool on a server alias T3 can't list).
 * Rules naming another tool or server are trusted not to be aliases for this one.
 */
export function claudeRulesMayCoverMcpTool(
  rules: ReadonlyArray<ClaudePermissionRule>,
  behaviors: ReadonlyArray<ClaudePermissionRule["behavior"]>,
  server: string,
  tool: string,
): boolean {
  const toolName = claudeMcpToolName(server, tool);
  const toolPart = `__${claudeMcpToolNamePart(tool)}`;
  return rules.some((entry) => {
    const name = entry.rule.split("(", 1)[0] ?? entry.rule;
    if (!behaviors.includes(entry.behavior) || entry.notInEffect === true) return false;
    if (name.includes("*")) return claudeRuleGlobMatches(name, toolName);
    return (
      name.startsWith("mcp__") &&
      (toolName === name || toolName.startsWith(`${name}__`) || name.endsWith(toolPart))
    );
  });
}
