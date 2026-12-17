import {
  withoutSidebarRowItem,
  type SidebarRowLayout,
} from "../../components/sidebar/sidebarRowLayout";

/**
 * With one machine the label says nothing, so rows drop the environment item. Removing it from
 * the layout, not blanking the label, keeps every card's reserved height true.
 */
export function sidebarRowLayoutForMachines(
  layout: SidebarRowLayout,
  environmentLabels: Iterable<string>,
): SidebarRowLayout {
  return new Set(environmentLabels).size > 1
    ? layout
    : withoutSidebarRowItem(layout, "environment");
}
