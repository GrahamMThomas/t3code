import { CommandId, type OrchestrationV2DomainEvent, type ThreadId } from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import { forkParked } from "../serverActivation.ts";
import * as ServerSettings from "../serverSettings.ts";
import { isTypedByUser, linearIssuesInText } from "../tickets/linearMessageUrls.ts";
import * as Orchestrator from "./Orchestrator.ts";

export class TicketMessageLinkReactor extends Context.Service<
  TicketMessageLinkReactor,
  {
    readonly start: () => Effect.Effect<void, never, Scope.Scope>;
    readonly handle: (event: OrchestrationV2DomainEvent) => Effect.Effect<void>;
  }
>()("t3/orchestration-v2/TicketMessageLinkReactor") {}

const make = Effect.gen(function* () {
  const engine = yield* Orchestrator.OrchestratorV2;
  const settings = yield* ServerSettings.ServerSettingsService;
  // Each issue links once per thread, so one unlinked by hand stays unlinked; a restart forgets.
  const linkedKeys = new Map<ThreadId, Set<string>>();

  const handle: TicketMessageLinkReactor["Service"]["handle"] = Effect.fnUntraced(
    function* (event) {
      if (event.type !== "message.updated" || !isTypedByUser(event.payload)) return;
      const { ticketLinks } = yield* settings.getSettings;
      const threadId = event.payload.threadId;
      const seen = linkedKeys.get(threadId) ?? new Set<string>();
      linkedKeys.set(threadId, seen);
      for (const issue of linearIssuesInText(event.payload.text, ticketLinks)) {
        if (seen.has(issue.key)) continue;
        seen.add(issue.key);
        yield* engine.dispatch({
          type: "thread.ticket.link",
          commandId: CommandId.make(`server:ticket-message-link:${event.id}:${issue.key}`),
          threadId,
          ticket: issue,
          source: "message",
        });
      }
    },
    (effect, event) =>
      effect.pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("linking a ticket from a user message failed", {
            threadId: event.threadId,
            cause,
          }),
        ),
      ),
  );

  const start: TicketMessageLinkReactor["Service"]["start"] = () =>
    forkParked(
      Stream.runForEach(engine.streamDomainEvents, handle).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("ticket message link event stream failed", { cause }),
        ),
      ),
    );

  return { start, handle } satisfies TicketMessageLinkReactor["Service"];
});

export const layer = Layer.effect(TicketMessageLinkReactor, make);
