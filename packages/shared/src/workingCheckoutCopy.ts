import { mFallback, msg } from "gt-i18n";
import type { MFunctionType } from "gt-i18n/types";

import type { WorkingCheckoutLocation } from "./workingCheckout.ts";

export function workingCheckoutLabel(
  location: WorkingCheckoutLocation,
  resolve: MFunctionType = mFallback,
): string {
  switch (location.kind) {
    case "checkout":
      return resolve(msg("Checkout", { $context: "noun, the main git checkout of a repository" }));
    case "worktree":
      return location.slot === null
        ? resolve(msg("Worktree"))
        : resolve(msg("Worktree · slot {slot}", { slot: location.slot }));
  }
}
