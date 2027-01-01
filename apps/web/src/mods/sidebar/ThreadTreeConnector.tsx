import { part, plural, useGT } from "gt-react";
import { AlarmClockIcon, ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";

import { cn } from "~/lib/utils";

import type { HandoffTreeMore, SidebarTreeRole } from "./threadTree";

/** The parent row's shape: a card, or a one-line row with a favicon. */
export type SidebarTreeTrunk = "card" | "line";

// The trunk drops from a card's fold chevron, or from the centre of a one-liner's favicon.
const TRUNK_CLASS: Record<SidebarTreeTrunk, string> = { card: "start-2", line: "start-4.5" };
const DROP_TOP_CLASS: Record<SidebarTreeTrunk, string> = {
  card: "top-7",
  line: "top-[calc(50%+0.625rem)]",
};
const ELBOW_CLASS: Record<SidebarTreeTrunk, string> = { card: "w-5", line: "w-2.5" };

/** Start padding of every card, in a tree or not, so titles line up beside the tree's gutter. */
export const CARD_INSET_CLASS = "ps-5";

/** Start padding that moves a child row's content past its elbow. */
export const TREE_CHILD_INSET_CLASS: Record<SidebarTreeTrunk, string> = {
  card: "ps-9",
  line: "ps-8",
};

const LINE_CLASS = "pointer-events-none absolute z-20 bg-muted-foreground/45";

function ChildElbow(props: { readonly trunk: SidebarTreeTrunk; readonly last: boolean }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          LINE_CLASS,
          TRUNK_CLASS[props.trunk],
          "-top-px w-px",
          props.last ? "h-[calc(50%+1px)]" : "bottom-0",
        )}
      />
      <span
        aria-hidden
        className={cn(
          LINE_CLASS,
          TRUNK_CLASS[props.trunk],
          "top-1/2 h-px",
          ELBOW_CLASS[props.trunk],
        )}
      />
    </>
  );
}

/** Ends a tree whose older finished threads are tucked away, and toggles them. */
export function ThreadTreeMoreRow(props: {
  readonly more: HandoffTreeMore;
  readonly trunk: SidebarTreeTrunk;
  readonly navigationParent: string | undefined;
  readonly onToggle: (parentKey: string) => void;
}) {
  const gt = useGT();
  const { count, expanded, parentKey } = props.more;
  return (
    <li className="relative list-none">
      <ChildElbow trunk={props.trunk} last />
      <button
        type="button"
        data-sidebar-row={`${parentKey}:more`}
        data-sidebar-parent={props.navigationParent}
        aria-expanded={expanded}
        onClick={() => props.onToggle(parentKey)}
        className={cn(
          "flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-sm text-sidebar-muted-foreground hover:bg-sidebar-row-hover hover:text-sidebar-foreground",
          TREE_CHILD_INSET_CLASS[props.trunk],
        )}
      >
        <ChevronDownIcon aria-hidden className={cn("size-4 shrink-0", expanded && "rotate-180")} />
        {expanded
          ? gt`Show less`
          : gt`${plural(
              { count },
              {
                one: part`Show ${{ count }} more`,
                other: part`Show ${{ count }} more`,
              },
            )}`}
      </button>
    </li>
  );
}

/** Elbow lines from the parent to each child, plus the parent's fold chevron. */
export function ThreadTreeConnector(props: {
  readonly role: SidebarTreeRole;
  readonly trunk: SidebarTreeTrunk;
  readonly threadKey: string;
  readonly onToggleFold: (parentKey: string) => void;
}) {
  const gt = useGT();
  if (props.role.kind === "child") {
    return (
      <>
        <ChildElbow trunk={props.trunk} last={props.role.last} />
        {props.role.needsYou ? (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-1 start-0 z-20 w-0.5 rounded-full bg-success"
          />
        ) : null}
      </>
    );
  }
  const { folded } = props.role;
  const stop = (event: ReactPointerEvent | ReactMouseEvent) => event.stopPropagation();
  const FoldIcon = folded ? ChevronRightIcon : ChevronDownIcon;
  return (
    <>
      {props.role.hasChildRows ? (
        <span
          aria-hidden
          className={cn(
            LINE_CLASS,
            TRUNK_CLASS[props.trunk],
            DROP_TOP_CLASS[props.trunk],
            "bottom-0 w-px",
          )}
        />
      ) : null}
      <button
        type="button"
        aria-expanded={!folded}
        aria-label={folded ? gt`Show handed-off threads` : gt`Hide handed-off threads`}
        className={cn(
          "absolute z-20 inline-flex cursor-pointer items-center rounded-sm text-muted-foreground/70 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          props.trunk === "card" ? "start-0.5 top-3.5" : "start-0 inset-y-0",
        )}
        onPointerDown={stop}
        onClick={(event) => {
          stop(event);
          props.onToggleFold(props.threadKey);
        }}
      >
        <FoldIcon aria-hidden className="size-3" />
      </button>
    </>
  );
}

/** The parent's status while it sleeps: how many handed-off threads are still open. */
export function ThreadTreeOpenCount(props: {
  readonly count: number;
  readonly iconClassName: string;
}) {
  const gt = useGT();
  return (
    <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
      <AlarmClockIcon aria-hidden className={cn("shrink-0", props.iconClassName)} />
      {gt({ context: "handed-off threads still open" })`${{ count: props.count }} open`}
    </span>
  );
}
