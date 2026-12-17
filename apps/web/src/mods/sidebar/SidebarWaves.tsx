import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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

/** Where the hills read from and draw into: the whole sidebar, and the thread list inside it. */
interface WaveSurface {
  readonly root: HTMLElement;
  readonly list: HTMLElement;
  readonly host: HTMLElement;
  readonly bands: BandElements;
}

const SCROLL_SETTLE_MS = 150;

function placeBands({ root, list, host, bands }: WaveSurface): void {
  const rootTop = root.getBoundingClientRect().top;
  for (const shelf of WAVE_SHELVES) {
    const band = bands.get(shelf);
    if (!band) continue;
    const header = list.querySelector(`[data-testid="sidebar-${shelf}-header"]`);
    if (!header) {
      band.dataset.visible = "false";
      continue;
    }
    const top = header.getBoundingClientRect().top - rootTop - WAVE_CREST_OFFSET_PX;
    band.style.transform = `translateY(${top}px)`;
    band.dataset.visible = "true";
  }
  host.dataset.ready = "true";
}

/** Re-places the bands when the list scrolls, resizes, or gains or loses rows. */
function observeShelfPositions(surface: WaveSurface): () => void {
  const { root, list, host } = surface;
  const place = () => placeBands(surface);
  let stopResizes = () => {};
  const observeRows = () => {
    stopResizes();
    stopResizes = observeResize([root, list, ...list.querySelectorAll(":scope > ul > li")], place);
  };
  // Mutation callbacks run before paint, so a moved header and its band land in the same frame.
  const mutations = new MutationObserver(() => {
    observeRows();
    place();
  });
  // Bands follow scrolling exactly; the glide is only for sections changing size.
  let settleTimer: ReturnType<typeof setTimeout> | undefined;
  const onScroll = () => {
    host.dataset.scrolling = "true";
    place();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => delete host.dataset.scrolling, SCROLL_SETTLE_MS);
  };
  const viewport = list.closest("[data-slot='scroll-area-viewport']");
  root.dataset.sidebarWavesRoot = "true";
  observeRows();
  mutations.observe(list, { childList: true, subtree: true });
  viewport?.addEventListener("scroll", onScroll, { passive: true });
  place();
  return () => {
    clearTimeout(settleTimer);
    stopResizes();
    mutations.disconnect();
    viewport?.removeEventListener("scroll", onScroll);
    delete root.dataset.sidebarWavesRoot;
  };
}

function WaveBands(props: { bands: BandElements }) {
  return WAVE_SHELVES.map((shelf) => (
    <div
      key={shelf}
      ref={(node) => {
        if (node) props.bands.set(shelf, node);
        else props.bands.delete(shelf);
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
  ));
}

/**
 * Sunset hills behind the whole sidebar, whose crests ride the Working, Snoozed and Settled
 * shelf headers. Mounted inside the thread list, drawn into the sidebar root so they reach the
 * footer.
 */
export function SidebarWaves() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [bands] = useState<BandElements>(() => new Map());
  const root = anchor?.closest<HTMLElement>("[data-sidebar='sidebar']") ?? null;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the band DOM nodes on the shelf headers' live positions
  useEffect(() => {
    const list = anchor?.parentElement;
    const host = hostRef.current;
    if (!root || !list || !host) return;
    return observeShelfPositions({ root, list, host, bands });
  }, [anchor, root, bands]);
  return (
    <>
      <span ref={setAnchor} hidden />
      {root
        ? createPortal(
            <div
              ref={hostRef}
              aria-hidden
              // Inline so the hills can never take clicks, even where the mod stylesheet is absent.
              style={{
                position: "absolute",
                inset: 0,
                zIndex: -1,
                overflow: "clip",
                pointerEvents: "none",
              }}
              data-sidebar-waves
            >
              <WaveBands bands={bands} />
            </div>,
            root,
          )
        : null}
    </>
  );
}
