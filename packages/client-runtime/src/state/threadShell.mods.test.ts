import {
  EnvironmentId,
  type OrchestrationV2ShellSnapshot,
  type OrchestrationV2ThreadFamily,
  type OrchestrationV2ThreadShell,
} from "@t3tools/contracts";
import * as Option from "effect/Option";
import { AsyncResult, Atom, AtomRegistry } from "effect/reactivity";
import { describe, expect, it } from "vite-plus/test";

import { PrimaryConnectionTarget } from "../connection/model.ts";
import type { EnvironmentConnectionPhase } from "../connection/presentation.ts";
import type { EnvironmentShellState } from "./shell.ts";
import { v2ShellSnapshot, v2ThreadShell } from "./orchestrationV2TestFixtures.ts";
import { createEnvironmentThreadShellAtoms } from "./threadShell.ts";

const environmentId = EnvironmentId.make("environment-v2");

function makeHarness() {
  const snapshotAtom = Atom.make<OrchestrationV2ShellSnapshot | null>(v2ShellSnapshot);
  const familyAtom = Atom.make<AsyncResult.AsyncResult<OrchestrationV2ThreadFamily, unknown>>(
    AsyncResult.initial(),
  );
  const catalogValueAtom = Atom.make({
    isReady: true,
    entries: new Map([
      [
        environmentId,
        {
          target: new PrimaryConnectionTarget({
            environmentId,
            label: "Environment",
            httpBaseUrl: "https://example.test",
            wsBaseUrl: "wss://example.test",
          }),
          profile: Option.none(),
          enabled: true,
        },
      ],
    ]),
  });
  return {
    registry: AtomRegistry.make(),
    snapshotAtom,
    threads: createEnvironmentThreadShellAtoms({
      catalogValueAtom,
      snapshotAtom: () => snapshotAtom,
      connectionPhaseAtom: () => Atom.make<EnvironmentConnectionPhase>("connected"),
      shellStateAtom: () =>
        Atom.make<Pick<EnvironmentShellState, "status" | "removedAt">>({
          status: "live",
          removedAt: new Map(),
        }),
      threadFamilyAtom: () => familyAtom,
      hiddenThreadTagsAtom: () => Atom.make(null),
      threadGroupsEnabledAtom: () => Atom.make(true),
    }),
  };
}

describe("thread workspace", () => {
  it("follows the agent's working checkout so the Diff panel reads the slot", () => {
    const harness = makeHarness();
    const setThread = (thread: OrchestrationV2ThreadShell, sequence: number) =>
      harness.registry.set(harness.snapshotAtom, {
        ...v2ShellSnapshot,
        snapshotSequence: sequence,
        threads: [thread],
      });
    setThread(v2ThreadShell, 1);
    const workspaceAtom = harness.threads.threadWorkspaceAtom({
      environmentId,
      threadId: v2ThreadShell.id,
    });
    const dispose = harness.registry.mount(workspaceAtom);
    try {
      expect(harness.registry.get(workspaceAtom)?.workingCheckoutPath).toBeNull();

      const slot = "/Users/me/.treehouse/repo-a0d3b7/5/repo";
      setThread({ ...v2ThreadShell, workingCheckoutPath: slot }, 2);
      expect(harness.registry.get(workspaceAtom)).toEqual({
        projectId: v2ThreadShell.projectId,
        worktreePath: v2ThreadShell.worktreePath,
        workingCheckoutPath: slot,
      });
    } finally {
      dispose();
      harness.registry.dispose();
    }
  });
});
