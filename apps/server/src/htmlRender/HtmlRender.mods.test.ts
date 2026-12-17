import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import { ThreadId } from "@t3tools/contracts";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import { resolveAttachmentPathById } from "../attachmentStore.ts";
import * as ServerConfig from "../config.ts";
import * as ThreadViewers from "../orchestration-v2/ThreadViewers.ts";
import * as PreviewBrowser from "../preview/PreviewBrowser.ts";
import * as ExternalLauncher from "../process/externalLauncher.ts";
import * as HtmlRender from "./HtmlRender.ts";

const layerHtmlRender = (launchBrowser: (target: string) => Effect.Effect<void>) =>
  HtmlRender.layer.pipe(
    Layer.provide(
      Layer.succeed(
        ExternalLauncher.ExternalLauncher,
        ExternalLauncher.ExternalLauncher.of({
          resolveAvailableEditors: () => Effect.succeed([]),
          resolveFileManagerRevealKind: () => Effect.undefined,
          resolveSettledAvailableEditors: () => Effect.succeed([]),
          resolveSettledFileManagerRevealKind: () => Effect.undefined,
          launchBrowser,
          launchEditor: () => Effect.void,
        }),
      ),
    ),
    Layer.provideMerge(ThreadViewers.layer),
    Layer.provide(
      Layer.succeed(
        PreviewBrowser.PreviewBrowser,
        PreviewBrowser.PreviewBrowser.of({
          executable: Effect.succeed("/nonexistent/preview-browser"),
          installed: Effect.succeedNone,
        }),
      ),
    ),
    Layer.provideMerge(McpProviderSessions.layer),
    Layer.provideMerge(ServerConfig.layerTest(process.cwd(), { prefix: "t3-html-render-" })),
    Layer.provideMerge(NodeServices.layer),
  );

describe("HtmlRender host browser", () => {
  it.effect("opens the stored page in the host browser, and a failed open still publishes", () =>
    Effect.gen(function* () {
      const launches = yield* Ref.make<ReadonlyArray<string>>([]);
      const launchBrowser = (target: string) =>
        Ref.update(launches, (targets) => [...targets, target]).pipe(
          Effect.andThen(Effect.die("No browser on this host.")),
        );
      yield* Effect.gen(function* () {
        const config = yield* ServerConfig.ServerConfig;
        const htmlRender = yield* HtmlRender.HtmlRender;
        const reference = yield* htmlRender.publish({
          localImages: true,
          threadId: ThreadId.make("thread-html-open"),
          html: "<p>Opened</p>",
          title: "Opened",
          height: 200,
        });
        const stored = resolveAttachmentPathById({
          attachmentsDir: config.attachmentsDir,
          attachmentId: reference.attachmentId,
        });
        expect(stored).not.toBe(null);
        expect(yield* Ref.get(launches)).toEqual([stored]);
      }).pipe(Effect.provide(layerHtmlRender(launchBrowser)));
    }),
  );
});
