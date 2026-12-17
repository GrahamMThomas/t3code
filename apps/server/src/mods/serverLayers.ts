import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as ThreadTitleRefreshReactor from "../orchestration-v2/ThreadTitleRefreshReactor.ts";
import * as TicketBranchLinkReactor from "../orchestration-v2/TicketBranchLinkReactor.ts";
import * as TicketExternalLinkReactor from "../orchestration-v2/TicketExternalLinkReactor.ts";
import * as TicketMessageLinkReactor from "../orchestration-v2/TicketMessageLinkReactor.ts";
import * as RuntimeLayer from "../orchestration-v2/runtimeLayer.ts";
import * as ProcessRunner from "../processRunner.ts";
import * as BeadsTicketReader from "../tickets/BeadsTicketReader.ts";

/** Fork reactors started with the server's runtime core. */
export const layerReactors = Layer.mergeAll(
  Layer.effectDiscard(
    Effect.gen(function* () {
      const service = yield* TicketBranchLinkReactor.TicketBranchLinkReactor;
      yield* service.start();
    }),
  ).pipe(Layer.provide(TicketBranchLinkReactor.layer)),
  Layer.effectDiscard(
    Effect.gen(function* () {
      const service = yield* ThreadTitleRefreshReactor.ThreadTitleRefreshReactor;
      yield* service.start();
    }),
  ).pipe(Layer.provide(ThreadTitleRefreshReactor.layer)),
  Layer.effectDiscard(
    Effect.gen(function* () {
      const service = yield* TicketMessageLinkReactor.TicketMessageLinkReactor;
      yield* service.start();
    }),
  ).pipe(Layer.provide(TicketMessageLinkReactor.layer)),
  Layer.effectDiscard(
    Effect.gen(function* () {
      const service = yield* TicketExternalLinkReactor.TicketExternalLinkReactor;
      yield* service.start();
    }),
  ).pipe(
    Layer.provide(TicketExternalLinkReactor.layer),
    Layer.provide(RuntimeLayer.layerProjectService),
  ),
);

export const layerBeadsTicketReader = BeadsTicketReader.layer.pipe(
  Layer.provide(ProcessRunner.layer),
);
