// The drawn bar's `px-4` and its buttons' `gap-3`.
const BAR_INSET = 16;
const BAR_GAP = 12;

/**
 * Where the collapsed Large Title sits, as UIKit places it: centered on the bar while it clears the trailing
 * buttons, otherwise moved toward the leading edge, and truncated only once it no longer fits beside them.
 */
export function collapsedTitlePlacement(bar: number, actions: number, title: number) {
  const room = Math.max(0, bar - 2 * BAR_INSET - (actions > 0 ? actions + BAR_GAP : 0));
  const width = Math.min(title, room);
  return { left: Math.max(BAR_INSET, Math.min((bar - width) / 2, BAR_INSET + room - width)), room };
}
