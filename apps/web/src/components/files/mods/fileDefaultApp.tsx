import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EditorId, EnvironmentId } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { ExternalLinkIcon } from "lucide-react";

import { stackedThreadToast, toastManager } from "~/components/ui/toast";
import { useClientSettings } from "~/hooks/useSettings";
import {
  allowsIntegratedBrowserForFiles,
  opensInDefaultApp,
} from "~/mods/defaultAppLinks/defaultAppLinks";
import { useOpenInDefaultApp } from "~/mods/defaultAppLinks/useOpenInDefaultApp";

import { FileSurfaceAction } from "../fileSurfaceChrome";

export interface FileDefaultApp {
  /** Whether the previewed workspace file, if any, opens with the host's default app. */
  readonly canOpen: (previewPath: string | null) => boolean;
  readonly allowsIntegratedBrowser: (canOpenInDefaultApp: boolean) => boolean;
  readonly open: (absolutePath: string | null) => void;
}

export function useFileDefaultApp(
  environmentId: EnvironmentId | null,
  availableEditors: ReadonlyArray<EditorId>,
): FileDefaultApp {
  const gt = useGT();
  const linkTarget = useClientSettings((settings) => settings.browserLinkTarget);
  const openInDefaultApp = useOpenInDefaultApp(environmentId, availableEditors);
  return {
    canOpen: (previewPath) =>
      openInDefaultApp !== undefined && previewPath !== null && opensInDefaultApp(previewPath),
    allowsIntegratedBrowser: (canOpenInDefaultApp) =>
      allowsIntegratedBrowserForFiles({ linkTarget, canOpenInDefaultApp }),
    open: (absolutePath) => {
      if (!openInDefaultApp || !absolutePath) return;
      void (async () => {
        const result = await openInDefaultApp(absolutePath);
        if (result._tag === "Success" || isAtomCommandInterrupted(result)) {
          return;
        }
        const error = squashAtomCommandFailure(result);
        toastManager.add(
          stackedThreadToast({
            type: "error",
            title: gt`Unable to open file`,
            description: error instanceof Error ? error.message : gt`An error occurred.`,
          }),
        );
      })();
    },
  };
}

export function OpenWithDefaultAppAction({ onPress }: { onPress: () => void }) {
  const gt = useGT();
  return (
    <FileSurfaceAction label={gt`Open with default app`} onPress={onPress}>
      <ExternalLinkIcon className="size-3.5" />
    </FileSurfaceAction>
  );
}
