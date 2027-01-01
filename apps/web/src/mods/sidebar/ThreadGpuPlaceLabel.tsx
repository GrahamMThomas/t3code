import { type Msg, msg, useMessages } from "gt-react";

import { cn } from "~/lib/utils";

import type { GpuPlace } from "./gpuPlace";

const FAN_CENTERS = [9.3, 19.7];
const BLADE_ANGLES = [0, 120, 240];

const GPU_KIND_CLASS: Record<GpuPlace["kind"], string> = {
  running: "text-emerald-600 dark:text-emerald-400",
  waiting: "text-amber-600 dark:text-amber-400",
  hold: "text-muted-foreground",
};

function gpuPlaceMessage(place: GpuPlace): string | Msg {
  switch (place.kind) {
    case "running":
      return msg`Running on the GPU`;
    case "waiting":
      return msg`Number ${{ place: place.place }} in line for the GPU`;
    case "hold":
      return msg`Waiting: the GPU is on hold`;
  }
}

function gpuPlaceShortMessage(place: GpuPlace): string | Msg {
  switch (place.kind) {
    case "running":
      return msg({ context: "thread status: its job has the graphics card" })`Running`;
    case "waiting":
      return `#${place.place}`;
    case "hold":
      return msg({ context: "thread status: the graphics card is on hold" })`On hold`;
  }
}

/** A two-fan graphics card; the fans fill in while the card is in use. */
function GraphicsCardIcon(props: { readonly running: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 27 17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      // The time slot forces its icons square, which would shrink this wide one.
      className="h-3.5! w-5.5! shrink-0"
    >
      <path d="M1 1h2v15" />
      <rect x="3" y="1.5" width="23" height="12" rx="2" />
      <path d="M7 13.5v2.3h8v-2.3" />
      {FAN_CENTERS.map((x) => (
        <g key={x} transform={`translate(${x} 7.5)`}>
          <circle r="3.9" fill={props.running ? "currentColor" : "none"} fillOpacity="0.25" />
          {BLADE_ANGLES.map((angle) => (
            <path key={angle} d="M0 0q.4-2.2 2.1-2.6" transform={`rotate(${angle})`} />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** Where the thread's job stands in the line for the graphics card, in the row's status slot. */
export function ThreadGpuPlaceLabel(props: {
  readonly place: GpuPlace;
  readonly className?: string;
}) {
  const m = useMessages();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium tabular-nums",
        GPU_KIND_CLASS[props.place.kind],
        props.className,
      )}
    >
      <GraphicsCardIcon running={props.place.kind === "running"} />
      {m(gpuPlaceShortMessage(props.place))}
    </span>
  );
}

export function useGpuPlaceLabel(): (place: GpuPlace) => string {
  const m = useMessages();
  return (place) => m(gpuPlaceMessage(place));
}
