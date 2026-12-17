import { threadLinkCommand } from "./threadLinkCommand.ts";
import { threadTagCommand } from "./threadTagCommand.ts";
import { threadWatchCommand } from "./threadWatchCommand.ts";

/** Fork `t3 thread` subcommands, listed after `show`. */
export const forkThreadSubcommands = [
  threadLinkCommand,
  threadTagCommand,
  threadWatchCommand,
] as const;
