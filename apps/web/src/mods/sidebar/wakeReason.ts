import { isWakeReasonTag } from "@t3tools/contracts";

/** The wake kinds harbord sets, most urgent first. */
const WAKE_KINDS = ["ci", "conflict", "changes", "review", "comment", "approved"] as const;
export type WakeKind = (typeof WAKE_KINDS)[number];

export interface WakeReason {
  readonly kind: WakeKind;
  /** How many other known reasons the thread also carries. */
  readonly more: number;
}

/** The thread's most urgent wake reason; unknown `wake:<x>` kinds are ignored. */
export function topWakeReason(tags: ReadonlyArray<string> | undefined): WakeReason | null {
  const kinds = new Set(wakeReasonTags(tags).map((tag) => tag.slice("wake:".length)));
  const known = WAKE_KINDS.filter((kind) => kinds.has(kind));
  const [top] = known;
  return top === undefined ? null : { kind: top, more: known.length - 1 };
}

/** Every wake tag on the thread, unknown kinds included, so a visit clears them all. */
export function wakeReasonTags(tags: ReadonlyArray<string> | undefined): ReadonlyArray<string> {
  return tags?.filter(isWakeReasonTag) ?? [];
}
