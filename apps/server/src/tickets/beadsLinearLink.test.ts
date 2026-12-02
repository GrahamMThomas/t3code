import { assert, it } from "@effect/vitest";
import {
  BeadsTicketId,
  IsoDateTime,
  LinearIssueKey,
  type ThreadTicketLink,
} from "@t3tools/contracts";

import { linearIssueForBeadsTicket, newlyLinkedBeads } from "./beadsLinearLink.ts";

const STARTED_AT = "2026-12-02T10:00:00.000Z";
const NRX_URL = "https://linear.app/acme/issue/NRX-412/prechart-retry";

const beads = (id: string, linkedAt: string): ThreadTicketLink => ({
  tracker: "beads",
  id: BeadsTicketId.make(id),
  source: "agent",
  linkedAt: IsoDateTime.make(linkedAt),
});

const linear = (key: string): ThreadTicketLink => ({
  tracker: "linear",
  key: LinearIssueKey.make(key),
  url: `https://linear.app/acme/issue/${key}`,
  source: "manual",
  linkedAt: IsoDateTime.make(STARTED_AT),
});

const ids = (links: ReadonlyArray<ThreadTicketLink>) =>
  links.map((link) => (link.tracker === "beads" ? link.id : link.key));

it("counts only bd links missing from the last time the thread was seen", () => {
  const tickets = [beads("jax-1", "2026-11-01T00:00:00.000Z"), beads("jax-2", STARTED_AT)];
  const previous = new Set([BeadsTicketId.make("jax-1")]);
  assert.deepStrictEqual(ids(newlyLinkedBeads({ tickets, previous, startedAt: STARTED_AT })), [
    "jax-2",
  ]);
});

it("ignores bd links made before the server started on a thread it has not seen", () => {
  const tickets = [
    beads("jax-1", "2026-11-01T00:00:00.000Z"),
    beads("jax-2", "2026-12-02T10:00:05.000Z"),
    linear("NRX-1"),
  ];
  assert.deepStrictEqual(
    ids(newlyLinkedBeads({ tickets, previous: undefined, startedAt: STARTED_AT })),
    ["jax-2"],
  );
});

it("links the Linear issue named in the bd ticket's external ref", () => {
  assert.deepStrictEqual(linearIssueForBeadsTicket({ external_ref: NRX_URL }, []), {
    tracker: "linear",
    key: "NRX-412",
    url: NRX_URL,
  });
});

it.each([
  ["no external ref", undefined],
  ["an empty external ref", null],
  ["a non-Linear external ref", "https://github.com/acme/app/issues/7"],
])("links nothing for %s", (_label, external_ref) => {
  assert.isNull(linearIssueForBeadsTicket({ external_ref }, []));
});

it("links nothing when the thread already has that Linear issue", () => {
  assert.isNull(linearIssueForBeadsTicket({ external_ref: NRX_URL }, [linear("NRX-412")]));
});
