const SHADOWED_CALLBACK_CODE = "CLAUDE_SDK_CAN_USE_TOOL_SHADOWED";

const isShadowedCallbackWarning = (options: unknown): boolean =>
  typeof options === "object" &&
  options !== null &&
  "code" in options &&
  options.code === SHADOWED_CALLBACK_CODE;

/**
 * Runs `open` with the SDK's shadowed `canUseTool` warning muted. T3 pre-approves its own tools
 * and keeps the callback for the rest, so the warning is expected. `open` must be synchronous.
 */
export function withoutShadowedCallbackWarning<A>(open: () => A): A {
  const emitWarning = process.emitWarning;
  process.emitWarning = (...args: ReadonlyArray<unknown>) => {
    if (!isShadowedCallbackWarning(args[1])) Reflect.apply(emitWarning, process, args);
  };
  try {
    return open();
  } finally {
    process.emitWarning = emitWarning;
  }
}
