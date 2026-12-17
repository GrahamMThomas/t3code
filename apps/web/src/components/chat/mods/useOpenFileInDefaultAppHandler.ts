import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
  type AtomCommandResult,
} from "@t3tools/client-runtime/state/runtime";
import { useGT } from "gt-react";

import { stackedThreadToast, toastManager } from "../../ui/toast";
import { reportMarkdownActionFailure } from "../markdownActionFailure";

/** A file chip's "open with default app" handler, reporting failures like its siblings. */
export function useOpenFileInDefaultAppHandler(
  onOpenInDefaultApp: (() => Promise<AtomCommandResult<unknown, unknown>>) | undefined,
  targetPath: string,
): () => void {
  const gt = useGT();
  const reportFailure = (cause: unknown, error: unknown) => {
    reportMarkdownActionFailure(
      { operation: "open-file-in-default-app", target: targetPath },
      cause,
    );
    toastManager.add(
      stackedThreadToast({
        type: "error",
        title: gt`Unable to open file`,
        description: error instanceof Error ? error.message : gt`An error occurred.`,
      }),
    );
  };
  return () => {
    if (!onOpenInDefaultApp) {
      return;
    }
    void (async () => {
      try {
        const result = await onOpenInDefaultApp();
        if (result._tag === "Success" || isAtomCommandInterrupted(result)) {
          return;
        }
        reportFailure(result.cause, squashAtomCommandFailure(result));
      } catch (cause) {
        reportFailure(cause, cause);
      }
    })();
  };
}
