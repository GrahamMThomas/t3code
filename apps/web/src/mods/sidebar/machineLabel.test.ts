import { describe, expect, it } from "vite-plus/test";

import {
  DEFAULT_SIDEBAR_ROW_LAYOUT,
  resolveSidebarRowLayout,
  type SidebarRowLayout,
} from "../../components/sidebar/sidebarRowLayout";
import { sidebarRowLayoutForMachines } from "./machineLabel";

const layout = resolveSidebarRowLayout({
  top: ["projectIcon", "projectName", "spacer", "time"],
  middle: ["title"],
  bottom: ["environment:wide", "branch", "spacer", "pullRequest", "agents"],
});

const visibleIds = (resolved: SidebarRowLayout) =>
  (["top", "middle", "bottom"] as const).flatMap((line) => resolved[line].map((t) => t.id));

describe("sidebarRowLayoutForMachines", () => {
  it("hides the environment with one machine", () => {
    const resolved = sidebarRowLayoutForMachines(layout, ["This Mac"]);
    expect(visibleIds(resolved)).not.toContain("environment");
    expect(resolved.hidden.map((t) => t.id)).toContain("environment");
    expect(resolved.keepLines).toEqual(layout.keepLines);
  });

  it("counts machines by distinct label", () => {
    const resolved = sidebarRowLayoutForMachines(layout, ["This Mac", "This Mac"]);
    expect(visibleIds(resolved)).not.toContain("environment");
  });

  it("keeps the environment with two machines", () => {
    expect(sidebarRowLayoutForMachines(layout, ["This Mac", "Studio"])).toBe(layout);
  });

  it("leaves a layout without the environment alone", () => {
    const resolved = sidebarRowLayoutForMachines(DEFAULT_SIDEBAR_ROW_LAYOUT, []);
    expect(visibleIds(resolved)).toEqual(
      visibleIds(DEFAULT_SIDEBAR_ROW_LAYOUT).filter((id) => id !== "environment"),
    );
  });
});
