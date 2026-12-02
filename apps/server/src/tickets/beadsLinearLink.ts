import {
  type BeadsTicketDetail,
  type BeadsTicketId,
  type LinearTicketRef,
  parseLinearIssueUrl,
  type ThreadTicketLink,
  threadTicketKeysEqual,
} from "@t3tools/contracts";

export type BeadsLink = Extract<ThreadTicketLink, { readonly tracker: "beads" }>;

/**
 * bd links this thread did not have last time. With no record of last time (a thread
 * first seen since the server started), only links made since `startedAt` count.
 */
export function newlyLinkedBeads(input: {
  readonly tickets: ReadonlyArray<ThreadTicketLink>;
  readonly previous: ReadonlySet<BeadsTicketId> | undefined;
  readonly startedAt: string;
}): ReadonlyArray<BeadsLink> {
  return input.tickets.filter(
    (link): link is BeadsLink =>
      link.tracker === "beads" &&
      (input.previous === undefined
        ? link.linkedAt >= input.startedAt
        : !input.previous.has(link.id)),
  );
}

/** The Linear issue a bd ticket names in its external ref, unless the thread already links it. */
export function linearIssueForBeadsTicket(
  detail: Pick<BeadsTicketDetail, "external_ref">,
  tickets: ReadonlyArray<ThreadTicketLink>,
): LinearTicketRef | null {
  const issue = detail.external_ref ? parseLinearIssueUrl(detail.external_ref) : null;
  if (issue === null) return null;
  return tickets.some((link) => threadTicketKeysEqual(link, issue)) ? null : issue;
}
