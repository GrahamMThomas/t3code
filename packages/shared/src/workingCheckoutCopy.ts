import { mSource, msg } from "gt-i18n";
import type { M } from "gt-i18n";

import type { WorkingCheckoutLocation } from "./workingCheckout.ts";

export function workingCheckoutLabel(
  location: WorkingCheckoutLocation,
  resolve: M = mSource,
): string {
  switch (location.kind) {
    case "checkout":
      return resolve(msg({ context: "noun, the main git checkout of a repository" })`Checkout`);
    case "worktree":
      return location.slot === null
        ? resolve(msg`Worktree`)
        : resolve(msg`Worktree · slot ${{ slot: location.slot }}`);
  }
}
