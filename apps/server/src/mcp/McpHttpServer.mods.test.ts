import { expect, it } from "@effect/vitest";
import { NodeHttpServer } from "@effect/platform-node";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { EnvironmentId, ProviderInstanceId, ThreadId } from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import { HttpBody, HttpClient, HttpRouter } from "effect/http";

import * as ServerEnvironment from "../environment/ServerEnvironment.ts";
import { descriptorOf } from "../peer/PeerLinks.testkit.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as McpHttpServer from "./McpHttpServer.ts";
import * as McpSessionRegistry from "./McpSessionRegistry.ts";

const environmentDescriptor = descriptorOf(
  EnvironmentId.make("environment-mcp-test"),
  "MCP HTTP server test",
);
const layerSessionRegistry = McpSessionRegistry.layer.pipe(
  Layer.provide(
    Layer.succeed(ServerEnvironment.ServerEnvironment, {
      getEnvironmentId: Effect.succeed(environmentDescriptor.environmentId),
      getDescriptor: Effect.succeed(environmentDescriptor),
    }),
  ),
  Layer.provide(NodeCrypto.layer),
);
const threadId = ThreadId.make("thread-mcp-test");

it.effect("keeps MCP requests out of the HTTP request log", () => {
  const messages: Array<unknown> = [];
  const logger = Logger.make(({ message }) => messages.push(message));
  return Effect.scoped(
    Effect.gen(function* () {
      const registryContext = yield* Layer.build(layerSessionRegistry);
      const registry = Context.get(registryContext, McpSessionRegistry.McpSessionRegistry);
      const issued = yield* registry.issue({
        threadId,
        providerInstanceId: ProviderInstanceId.make("codex"),
      });
      const layerServer = McpHttpServer.layerMcpTransport(Layer.empty).pipe(
        Layer.provide(ServerSettings.layerTest()),
        Layer.provide(Layer.succeedContext(registryContext)),
      );
      yield* HttpRouter.serve(layerServer, { disableListenLog: true }).pipe(Layer.build);
      const httpClient = yield* HttpClient.HttpClient;

      const response = yield* httpClient.post("/mcp", {
        headers: {
          accept: "application/json, text/event-stream",
          authorization: issued.config.authorizationHeader,
        },
        body: HttpBody.text(
          `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"mcp-test","version":"1.0.0"}}}`,
          "application/json",
        ),
      });
      expect(response.status).toBe(200);
      expect(JSON.stringify(messages)).not.toContain("Sent HTTP response");
    }),
  ).pipe(
    Effect.provide(
      NodeHttpServer.layerTest.pipe(
        Layer.provideMerge(Logger.layer([logger], { mergeWithExisting: false })),
      ),
    ),
  );
});
