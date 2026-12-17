export type WaveShelf = "working" | "snoozed" | "settled";

interface WaveLayer {
  readonly colorVar: string;
  readonly base: number;
  readonly amplitude: number;
  readonly seed: number;
}

export const WAVE_SHELVES: ReadonlyArray<WaveShelf> = ["working", "snoozed", "settled"];

/** Distance above a shelf header where its band's crest line sits. */
export const WAVE_CREST_OFFSET_PX = 34;
/** Bands are drawn tall and clipped, so a band always reaches the bottom of the sidebar. */
export const WAVE_BAND_HEIGHT_PX = 4000;
/** Drawn twice the visible width so the idle drift loops without a seam. */
export const WAVE_PATH_WIDTH = 600;

export const WAVE_LAYERS: Readonly<Record<WaveShelf, ReadonlyArray<WaveLayer>>> = {
  working: [
    { colorVar: "--sidebar-waves-1", base: 30, amplitude: 18, seed: 0.4 },
    { colorVar: "--sidebar-waves-2", base: 64, amplitude: 12, seed: 2.1 },
  ],
  snoozed: [
    { colorVar: "--sidebar-waves-3", base: 30, amplitude: 16, seed: 1.3 },
    { colorVar: "--sidebar-waves-4", base: 60, amplitude: 12, seed: 3.0 },
  ],
  settled: [
    { colorVar: "--sidebar-waves-5", base: 30, amplitude: 14, seed: 4.4 },
    { colorVar: "--sidebar-waves-6", base: 62, amplitude: 10, seed: 5.2 },
  ],
};

type Point = readonly [x: number, y: number];

const WAVE_POINTS = 8;

function wavePoints(layer: WaveLayer): ReadonlyArray<Point> {
  const half = WAVE_POINTS / 2;
  return Array.from({ length: WAVE_POINTS + 1 }, (_, i): Point => {
    // The phase repeats every half width, so translating by half the path lands on the same shape.
    const t = ((i % half) / half) * Math.PI * 2;
    const y =
      layer.base +
      layer.amplitude * (Math.sin(t + layer.seed) * 0.7 + Math.sin(2 * t + layer.seed * 1.9) * 0.3);
    return [(i / WAVE_POINTS) * WAVE_PATH_WIDTH, y];
  });
}

/** A closed SVG path: a smooth wavy top edge (Catmull-Rom as cubic Béziers), filled down to the band height. */
export function wavePath(layer: WaveLayer): string {
  const points = wavePoints(layer);
  const at = (i: number): Point => points[Math.min(Math.max(i, 0), points.length - 1)]!;
  const curves = points.slice(0, -1).map((_, i) => {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = `${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}`;
    const c2 = `${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}`;
    return `C ${c1}, ${c2}, ${p2[0]} ${p2[1]}`;
  });
  const [x0, y0] = at(0);
  return `M ${x0} ${y0} ${curves.join(" ")} L ${WAVE_PATH_WIDTH} ${WAVE_BAND_HEIGHT_PX} L 0 ${WAVE_BAND_HEIGHT_PX} Z`;
}
