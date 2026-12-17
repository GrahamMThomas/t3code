import { assert, describe, it } from "@effect/vitest";

import { buildRuntimeInstructions } from "./runtimeInstructions.ts";

describe("buildRuntimeInstructions", () => {
  it("waits on a PR by ending the turn, with no watch and no poll loop", () => {
    const instructions = buildRuntimeInstructions({ harness: "Codex" });

    assert.include(instructions, "Links persist across pushes.");
    // harbord wakes threads on PR news; agents have no watch tools.
    assert.notInclude(instructions, "watch_pull_request");
    assert.notInclude(instructions, "babysit");
    assert.include(
      instructions,
      "After PR work, a child's last line is: PR <full URL>, head <SHA>, checks and reviews <state>.",
    );
    assert.include(
      instructions,
      "For PR waits, no sleep, loops, gh --watch, Monitor or ScheduleWakeup: end your turn",
    );
    assert.include(
      instructions,
      "When the task names a Linear issue or bd ticket, link it with link_ticket.",
    );
  });
});
