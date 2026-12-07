import { create } from "zustand";

const ROCKET_COUNT = 28;
const FLAME_COUNT = 16;
const GLYPH_HEADING_DEG = -45;

export interface SettleRocket {
  readonly id: number;
  readonly leftPercent: number;
  readonly driftVw: number;
  /** Turns the up-right 🚀 glyph to face its flight path. */
  readonly tiltDeg: number;
  readonly delayMs: number;
  readonly durationMs: number;
  readonly sizeRem: number;
}

interface SettleFlame {
  readonly id: number;
  readonly leftPercent: number;
  readonly delayMs: number;
  readonly sizeRem: number;
}

export interface SettleBurst {
  readonly id: number;
  readonly rockets: ReadonlyArray<SettleRocket>;
  readonly flames: ReadonlyArray<SettleFlame>;
}

type Random = () => number;

const between = (random: Random, min: number, max: number): number => min + random() * (max - min);

export function createSettleBurst(id: number, random: Random): SettleBurst {
  const rockets = Array.from({ length: ROCKET_COUNT }, (_, index): SettleRocket => {
    const driftVw = between(random, -35, 35);
    return {
      id: index,
      leftPercent: between(random, 2, 98),
      driftVw,
      tiltDeg: GLYPH_HEADING_DEG + (Math.atan2(driftVw, 110) * 180) / Math.PI,
      delayMs: between(random, 0, 900),
      durationMs: between(random, 1300, 1900),
      sizeRem: between(random, 1.6, 3.4),
    };
  });
  const flames = Array.from({ length: FLAME_COUNT }, (_, index): SettleFlame => ({
    id: index,
    leftPercent: ((index + 0.5) / FLAME_COUNT) * 100 + between(random, -2, 2),
    delayMs: between(random, 0, 300),
    sizeRem: between(random, 3, 5.5),
  }));
  return { id, rockets, flames };
}

function prefersReducedMotion(): boolean {
  return (
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface SettleCelebrationState {
  readonly burst: SettleBurst | null;
  readonly celebrate: () => void;
  readonly finish: (burstId: number) => void;
}

let nextBurstId = 1;

export const useSettleCelebrationStore = create<SettleCelebrationState>((set) => ({
  burst: null,
  celebrate: () => {
    if (prefersReducedMotion()) return;
    set({ burst: createSettleBurst(nextBurstId++, Math.random) });
  },
  // A newer burst replaces the old one, so a late end event must not clear it.
  finish: (burstId) => set((state) => (state.burst?.id === burstId ? { burst: null } : state)),
}));
