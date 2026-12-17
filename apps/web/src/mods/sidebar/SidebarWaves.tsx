import { useEffect, useRef } from "react";
import { observeResize } from "~/lib/observeResize";
import {
  WAVE_BAND_HEIGHT_PX,
  WAVE_CREST_OFFSET_PX,
  WAVE_LAYERS,
  WAVE_PATH_WIDTH,
  WAVE_SHELVES,
  type WaveShelf,
  wavePath,
} from "./wavePaths";

type BandElements = Map<WaveShelf, HTMLDivElement>;

function placeBands(host: HTMLElement, bands: BandElements): void {
  const container = host.parentElement;
  if (!container) return;
  const containerTop = container.getBoundingClientRect().top;
  for (const shelf of WAVE_SHELVES) {
    const band = bands.get(shelf);
    if (!band) continue;
    const header = container.querySelector(`[data-testid="sidebar-${shelf}-header"]`);
    if (!header) {
      band.dataset.visible = "false";
      continue;
    }
    const top = header.getBoundingClientRect().top - containerTop - WAVE_CREST_OFFSET_PX;
    band.style.transform = `translateY(${top}px)`;
    band.dataset.visible = "true";
  }
  host.dataset.ready = "true";
}

/** Re-places the bands whenever anything in the list changes size or is added or removed. */
function observeShelfPositions(host: HTMLElement, bands: BandElements): () => void {
  const container = host.parentElement;
  if (!container) return () => {};
  const place = () => placeBands(host, bands);
  let stopResizes = () => {};
  const observeRows = () => {
    stopResizes();
    stopResizes = observeResize(
      [container, ...container.querySelectorAll(":scope > ul > li")],
      place,
    );
  };
  // Mutation callbacks run before paint, so a moved header and its band land in the same frame.
  const mutations = new MutationObserver(() => {
    observeRows();
    place();
  });
  observeRows();
  mutations.observe(container, { childList: true, subtree: true });
  place();
  return () => {
    stopResizes();
    mutations.disconnect();
  };
}

/** Sunset hills behind the thread list, whose crests ride the Snoozed and Settled shelf headers. */
export function SidebarWaves() {
  const hostRef = useRef<HTMLDivElement>(null);
  const bandsRef = useRef<BandElements>(new Map());
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the band DOM nodes on the shelf headers' live positions
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    return observeShelfPositions(host, bandsRef.current);
  }, []);
  return (
    <div
      ref={hostRef}
      aria-hidden
      // Inline so the hills can never take clicks, even where the mod stylesheet is absent.
      style={{ position: "absolute", inset: 0, overflow: "clip", pointerEvents: "none" }}
      data-sidebar-waves
    >
      {WAVE_SHELVES.map((shelf) => (
        <div
          key={shelf}
          ref={(node) => {
            if (node) bandsRef.current.set(shelf, node);
            else bandsRef.current.delete(shelf);
          }}
          className="sidebar-waves-band"
          data-visible="false"
          style={{ height: WAVE_BAND_HEIGHT_PX }}
        >
          {WAVE_LAYERS[shelf].map((layer, index) => (
            <svg
              key={layer.colorVar}
              className="sidebar-waves-layer"
              data-layer={index}
              viewBox={`0 0 ${WAVE_PATH_WIDTH} ${WAVE_BAND_HEIGHT_PX}`}
              preserveAspectRatio="none"
            >
              <path fill={`var(${layer.colorVar})`} d={wavePath(layer)} />
            </svg>
          ))}
        </div>
      ))}
    </div>
  );
}
