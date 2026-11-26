import { afterEach, assert, describe, it, vi } from "vite-plus/test";

import { withoutShadowedCallbackWarning } from "./claudeSdkWarnings.ts";

describe("withoutShadowedCallbackWarning", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mutes only the shadowed callback warning", () => {
    const emitted = vi.spyOn(process, "emitWarning").mockImplementation(() => {});

    const result = withoutShadowedCallbackWarning(() => {
      process.emitWarning("shadowed", { code: "CLAUDE_SDK_CAN_USE_TOOL_SHADOWED" });
      process.emitWarning("other", { code: "OTHER" });
      process.emitWarning("plain");
      return "opened";
    });

    assert.equal(result, "opened");
    assert.deepEqual(emitted.mock.calls, [["other", { code: "OTHER" }], ["plain"]]);
  });

  it("restores process.emitWarning when opening throws", () => {
    const original = process.emitWarning;

    assert.throws(() =>
      withoutShadowedCallbackWarning(() => {
        throw new Error("spawn failed");
      }),
    );
    assert.strictEqual(process.emitWarning, original);
  });
});
