import {
  AuthOrchestrationReadScope,
  ORCHESTRATION_PROTOCOL_QUERY_PARAM,
  ORCHESTRATION_PROTOCOL_VERSION,
  ORCHESTRATION_V2_WS_METHODS,
  WsRpcGroup,
} from "@t3tools/contracts";
import * as Clock from "effect/Clock";
import * as Console from "effect/Console";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";
import { Command, Flag } from "effect/cli";
import { RpcClient, RpcSerialization } from "effect/rpc";
import * as Socket from "effect/socket/Socket";

import * as EnvironmentAuth from "../auth/EnvironmentAuth.ts";
import { projectLocationFlags } from "../cli/config.ts";
import {
  printJson,
  reportThreadErrors,
  resolveProjectIn,
  ThreadServerUnreachableError,
} from "../cli/thread.ts";
import { withRunningServer } from "./withRunningServer.ts";
import type { ThreadWatchLine, ThreadWatchState } from "./threadWatchLines.ts";

// The scope revokes the session on exit; the TTL bounds one a killed watcher leaves behind.
const SESSION_TTL = Duration.days(1);
const SOCKET_OPEN_TIMEOUT = "15 seconds";
const PING_TIMEOUT = "15 seconds";

const socketUrl = (origin: string, ticket: string) => {
  const url = new URL("/ws", origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("wsTicket", ticket);
  url.searchParams.set(ORCHESTRATION_PROTOCOL_QUERY_PARAM, String(ORCHESTRATION_PROTOCOL_VERSION));
  return url.href;
};

// No retries: a watcher that loses the server exits so its supervisor restarts it.
const layerRpcProtocol = (url: string) =>
  Layer.effect(
    RpcClient.Protocol,
    RpcClient.makeProtocolSocket({
      pingTimeout: PING_TIMEOUT,
      retryTransientErrors: false,
      retryPolicy: Schedule.recurs(0),
    }),
  ).pipe(
    Layer.provide(
      Layer.mergeAll(
        Socket.layerWebSocket(url, { openTimeout: SOCKET_OPEN_TIMEOUT }).pipe(
          Layer.provide(Socket.layerWebSocketConstructorGlobal),
        ),
        RpcSerialization.layerJson,
      ),
    ),
  );

const printLine = (json: boolean, line: ThreadWatchLine) => {
  if (json) return printJson(line);
  switch (line.kind) {
    case "snapshot":
    case "updated":
      return Console.log(
        `${line.thread.threadId}  ${line.thread.status.padEnd(11)}  ${line.thread.title}`,
      );
    case "removed":
      return Console.log(`${line.threadId}  removed`);
    case "synchronized":
      return Effect.void;
  }
};

const watchThreads = Effect.fn("cli.thread.watch")(function* (flags: {
  readonly baseDir: Option.Option<string>;
  readonly json: boolean;
  readonly project: Option.Option<string>;
}) {
  const { initialThreadWatchState, nextThreadWatchLines } = yield* Effect.promise(
    () => import("./threadWatchLines.ts"),
  );
  return yield* withRunningServer(
    flags,
    Effect.fn("cli.thread.watch.connect")(function* (origin) {
      const environmentAuth = yield* EnvironmentAuth.EnvironmentAuth;
      const session = yield* Effect.acquireRelease(
        environmentAuth.issueSession({
          scopes: [AuthOrchestrationReadScope],
          subject: "cli",
          label: "t3 thread watch",
          ttl: SESSION_TTL,
        }),
        ({ sessionId }) =>
          environmentAuth.revokeSession(sessionId).pipe(Effect.ignore({ log: true })),
      );
      const ticket = yield* environmentAuth.issueWebSocketTicket(session, { use: "rpc" });
      const unreachable = (cause: unknown) => new ThreadServerUnreachableError({ origin, cause });
      // Built in this command's scope: a layer provided to `make` alone closes the socket on return.
      const protocol = yield* Layer.build(
        layerRpcProtocol(socketUrl(origin, Redacted.value(ticket.ticket))),
      );
      const client = yield* RpcClient.make(WsRpcGroup).pipe(Effect.provideContext(protocol));

      let state: ThreadWatchState | undefined;
      yield* client[ORCHESTRATION_V2_WS_METHODS.subscribeShell]({}).pipe(
        Stream.mapError(unreachable),
        Stream.runForEach(
          Effect.fnUntraced(function* (item) {
            if (state === undefined) {
              if (item.kind !== "snapshot") return;
              const project = Option.isSome(flags.project)
                ? yield* resolveProjectIn(item.snapshot.projects, flags.project.value)
                : undefined;
              state = initialThreadWatchState(project?.id ?? null);
            }
            const next = nextThreadWatchLines(state, item, yield* Clock.currentTimeMillis);
            state = next.state;
            for (const line of next.lines) yield* printLine(flags.json, line);
          }),
        ),
      );
      return yield* unreachable(new Error("The server ended the thread stream."));
    }),
  );
});

/**
 * `t3 thread watch [--json] [--project <id|path>]`: one line per thread change until killed,
 * so harbord reacts to a settle without polling `t3 thread list`.
 */
export const threadWatchCommand = Command.make("watch", {
  ...projectLocationFlags,
  project: Flag.String("project").pipe(
    Flag.withDescription("Project id or a path inside the project. Defaults to every project."),
    Flag.optional,
  ),
  json: Flag.Boolean("json").pipe(
    Flag.withDescription(
      "Print JSON lines: snapshot rows, then synchronized, then updated or removed.",
    ),
    Flag.withDefault(false),
  ),
}).pipe(
  Command.withDescription(
    "Print a line each time a thread changes, until stopped. Exits 1 when the server goes away.",
  ),
  Command.withHandler((flags) => watchThreads(flags).pipe(reportThreadErrors)),
);
