import {
  type BeadsTicketId,
  CommandId,
  type OrchestrationV2AppThread,
  type OrchestrationV2DomainEvent,
  type ThreadId,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import * as ProjectService from "../project/ProjectService.ts";
import { forkParked } from "../serverActivation.ts";
import * as BeadsTicketReader from "../tickets/BeadsTicketReader.ts";
import {
  type BeadsLink,
  linearIssueForBeadsTicket,
  newlyLinkedBeads,
} from "../tickets/beadsLinearLink.ts";
import * as Orchestrator from "./Orchestrator.ts";

/** Follows each newly linked bd ticket to the Linear issue in its external ref. */
export class TicketExternalLinkReactor extends Context.Service<
  TicketExternalLinkReactor,
  {
    readonly start: () => Effect.Effect<void, never, Scope.Scope>;
    readonly handle: (event: OrchestrationV2DomainEvent) => Effect.Effect<void>;
  }
>()("t3/orchestration-v2/TicketExternalLinkReactor") {}

const make = Effect.gen(function* () {
  const engine = yield* Orchestrator.OrchestratorV2;
  const beads = yield* BeadsTicketReader.BeadsTicketReader;
  const projects = yield* ProjectService.ProjectService;
  const startedAt = DateTime.formatIso(yield* DateTime.now);
  const seenBeads = new Map<ThreadId, ReadonlySet<BeadsTicketId>>();

  const workspaceRoot = (thread: OrchestrationV2AppThread) =>
    thread.worktreePath !== null
      ? Effect.succeed(thread.worktreePath)
      : projects.getById(thread.projectId).pipe(
          Effect.map((project) => Option.getOrUndefined(project)?.workspaceRoot),
          Effect.orElseSucceed(() => undefined),
        );

  // The Linear link takes the bd link's source: it was made the same way, one hop later.
  const followLink = Effect.fnUntraced(function* (
    thread: OrchestrationV2AppThread,
    link: BeadsLink,
  ) {
    const detail = yield* beads.read(
      { threadId: thread.id, id: link.id },
      { workspaceRoot: yield* workspaceRoot(thread) },
    );
    const latest = yield* engine.getThreadShell(thread.id);
    const issue = linearIssueForBeadsTicket(detail, latest?.tickets ?? []);
    if (issue === null) return;
    yield* engine.dispatch({
      type: "thread.ticket.link",
      commandId: CommandId.make(`server:ticket-external-link:${thread.id}:${link.id}`),
      threadId: thread.id,
      ticket: issue,
      source: link.source,
    });
  });

  const handle: TicketExternalLinkReactor["Service"]["handle"] = Effect.fnUntraced(
    function* (event) {
      if (event.type !== "thread.tickets-updated") return;
      const thread = event.payload;
      const tickets = thread.tickets ?? [];
      const added = newlyLinkedBeads({
        tickets,
        previous: seenBeads.get(thread.id),
        startedAt,
      });
      seenBeads.set(
        thread.id,
        new Set(tickets.flatMap((link) => (link.tracker === "beads" ? [link.id] : []))),
      );
      yield* Effect.forEach(added, (link) => followLink(thread, link), { discard: true });
    },
    (effect, event) =>
      effect.pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("linking a bd ticket's Linear issue failed", {
            threadId: event.threadId,
            cause,
          }),
        ),
      ),
  );

  // Forked per event so a slow bd read never holds up the next event.
  const start: TicketExternalLinkReactor["Service"]["start"] = () =>
    forkParked(
      Stream.runForEach(engine.streamDomainEvents, (event) =>
        handle(event).pipe(Effect.forkScoped({ startImmediately: true }), Effect.asVoid),
      ).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("ticket external link event stream failed", { cause }),
        ),
      ),
    );

  return { start, handle } satisfies TicketExternalLinkReactor["Service"];
});

export const layer = Layer.effect(TicketExternalLinkReactor, make);
