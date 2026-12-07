import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { createSettleBurst, useSettleCelebrationStore } from "./settleCelebrationStore";

function stubReducedMotion(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce, media: query }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  useSettleCelebrationStore.setState({ burst: null });
});

describe("createSettleBurst", () => {
  it("keeps every rocket and flame on screen", () => {
    const burst = createSettleBurst(1, () => 0.999);
    expect(burst.rockets.length).toBeGreaterThan(0);
    for (const rocket of burst.rockets) {
      expect(rocket.leftPercent).toBeGreaterThanOrEqual(0);
      expect(rocket.leftPercent).toBeLessThanOrEqual(100);
    }
    for (const flame of burst.flames) {
      expect(flame.leftPercent).toBeLessThanOrEqual(100);
    }
  });
});

describe("useSettleCelebrationStore", () => {
  it("starts a burst and clears it when that burst finishes", () => {
    stubReducedMotion(false);
    useSettleCelebrationStore.getState().celebrate();
    const burst = useSettleCelebrationStore.getState().burst;
    expect(burst).not.toBeNull();

    useSettleCelebrationStore.getState().finish(burst?.id ?? -1);
    expect(useSettleCelebrationStore.getState().burst).toBeNull();
  });

  it("ignores a stale finish from a burst that was replaced", () => {
    stubReducedMotion(false);
    const { celebrate, finish } = useSettleCelebrationStore.getState();
    celebrate();
    const first = useSettleCelebrationStore.getState().burst;
    celebrate();
    const second = useSettleCelebrationStore.getState().burst;

    finish(first?.id ?? -1);
    expect(useSettleCelebrationStore.getState().burst).toBe(second);
  });

  it("plays nothing when the OS asks for reduced motion", () => {
    stubReducedMotion(true);
    useSettleCelebrationStore.getState().celebrate();
    expect(useSettleCelebrationStore.getState().burst).toBeNull();
  });
});
