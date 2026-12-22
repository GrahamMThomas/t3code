import { threadLinkCommand } from "./threadLinkCommand.ts";
import { threadSnoozeCommand } from "./threadSnoozeCommand.ts";
import { threadTagCommand } from "./threadTagCommand.ts";
import { threadWatchCommand } from "./threadWatchCommand.ts";

/** Fork `t3 thread` subcommands, listed after `show`. */
export const forkThreadSubcommands = [
  threadLinkCommand,
  threadSnoozeCommand,
  threadTagCommand,
  threadWatchCommand,
] as const;
