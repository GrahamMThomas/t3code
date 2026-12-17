import type { ThreadId } from "@t3tools/contracts";

import { identicon, threadCallsign } from "./callsign";

import { cn } from "~/lib/utils";

const SIZE_PX = 24;
const COMPACT_SIZE_PX = 18;

/** The thread's fixed mark: its identicon, with the callsign under it. Compact marks a tree child. */
export function ThreadCallsignBadge(props: { threadId: ThreadId; compact: boolean }) {
  const callsign = threadCallsign(props.threadId);
  const { pixels, primary, secondary, text } = identicon(callsign);
  const fill = [undefined, primary, secondary] as const;
  const sizePx = props.compact ? COMPACT_SIZE_PX : SIZE_PX;
  return (
    <span
      className={cn("flex shrink-0 flex-col items-center gap-0.5", props.compact ? "w-9" : "w-11")}
    >
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="-0.5 -0.5 6 6"
        shapeRendering="crispEdges"
        style={{ filter: `drop-shadow(0 0 3px ${primary})` }}
        aria-hidden
      >
        <rect x={-0.5} y={-0.5} width={6} height={6} fill="var(--color-background)" />
        {pixels.map((pixel) => (
          <rect
            key={`${pixel.x}-${pixel.y}`}
            x={pixel.x}
            y={pixel.y}
            width={1}
            height={1}
            fill={fill[pixel.tone]}
          />
        ))}
      </svg>
      <span className="font-mono text-4xs tracking-widest" style={{ color: text }}>
        {callsign}
      </span>
    </span>
  );
}

/** The badge pinned to the card's leading edge, indented further for a tree child. */
export function ThreadCallsignSlot(props: { threadId: ThreadId; treeChild: boolean }) {
  return (
    <span
      className={cn(
        "absolute inset-y-0 flex items-center",
        props.treeChild ? "start-10" : "start-1.5",
      )}
    >
      <ThreadCallsignBadge threadId={props.threadId} compact={props.treeChild} />
    </span>
  );
}
