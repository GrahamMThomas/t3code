import { isWakeReasonTag } from "@t3tools/contracts";

/**
 * The wake kinds harbord sets, most urgent first. A planner tab's join wakes come first:
 * `wake:fire:<ticket>` (a ticket is ready to hand off) and `wake:integrate` (all children settled).
 */
const WAKE_KINDS = [
  "fire",
  "integrate",
  "ci",
  "conflict",
  "changes",
  "review",
  "comment",
  "approved",
] as const;
export type WakeKind = (typeof WAKE_KINDS)[number];

export type WakeReason = (
  | { readonly kind: Exclude<WakeKind, "fire"> }
  | { readonly kind: "fire"; readonly ticket: string }
) & {
  /** How many other known reasons the thread also carries. */
  readonly more: number;
};

const FIRE_PREFIX = "wake:fire:";

/** The thread's most urgent wake reason; unknown `wake:<x>` kinds are ignored. */
export function topWakeReason(tags: ReadonlyArray<string> | undefined): WakeReason | null {
  const wakeTags = wakeReasonTags(tags);
  const tickets = wakeTags.flatMap((tag) =>
    tag.startsWith(FIRE_PREFIX) && tag.length > FIRE_PREFIX.length
      ? [tag.slice(FIRE_PREFIX.length)]
      : [],
  );
  const [ticket, ...otherTickets] = tickets;
  const kinds = new Set(wakeTags.map((tag) => tag.slice("wake:".length)));
  const known = WAKE_KINDS.filter((kind) =>
    kind === "fire" ? ticket !== undefined : kinds.has(kind),
  );
  const [top] = known;
  if (top === undefined) return null;
  const more = known.length - 1 + otherTickets.length;
  if (top !== "fire") return { kind: top, more };
  return ticket === undefined ? null : { kind: top, ticket, more };
}

/** Every wake tag on the thread, unknown kinds included, so a visit clears them all. */
export function wakeReasonTags(tags: ReadonlyArray<string> | undefined): ReadonlyArray<string> {
  return tags?.filter(isWakeReasonTag) ?? [];
}
