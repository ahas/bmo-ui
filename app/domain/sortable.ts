import type { InjectionKey } from "vue";

// The arithmetic of a sortable list's carry (`docs/components.md`, "Sortable lists"): where a carried item would
// land, how far each other item slides to make room, where the carried item settles, and how fast the box that
// scrolls the list follows a carry to its edge, neither passing the list's ends. Every box is the one an item stood in when the carry lifted, in the
// page's coordinates, and a scroll since then is handed in rather than measured again.

/** How far a mouse or a pen press travels on a handle before it carries anything. */
export const SORTABLE_START_PX = 6;
/** How near the edge of the box that scrolls the list a carried item starts it scrolling. */
export const SORTABLE_EDGE_PX = 48;
/** How far that box scrolls in one frame at most, at its very edge. */
export const SORTABLE_SCROLL_MOST_PX = 18;
/** How far outside the list a pointer may let go and still be over it. */
export const SORTABLE_DROP_SLACK_PX = 48;

/** Where one item of the list stood when the carry lifted. */
export interface SortableBox {
  top: number;
  bottom: number;
}

/** Which items move, and among which: an item lands only among the items of its own group. */
export interface SortableReach {
  movable: (index: number) => boolean;
  group: (index: number) => unknown;
  // Whether the carried item may be let go on the item at a place; one of any group, or one that never moves.
  joins?: (from: number, index: number) => boolean;
}

// How much of a joinable item's height, at each of its ends, a carried item's middle crosses without being over it.
const JOIN_MARGIN = 0.25;

// The stretch of a joinable item's box where a carried item's middle is over it.
function joinSpan(box: SortableBox): SortableBox {
  const margin = (box.bottom - box.top) * JOIN_MARGIN;

  return { top: box.top + margin, bottom: box.bottom - margin };
}

/** The place of the item a carried one is over, to be let go on it, or null where it is over none. */
export function joinedPlace(boxes: SortableBox[], from: number, middle: number, reach: SortableReach): number | null {
  const at = boxes.findIndex((box, index) => {
    if (index === from || !reach.joins?.(from, index)) return false;

    const span = joinSpan(box);

    return middle >= span.top && middle <= span.bottom;
  });

  return at < 0 ? null : at;
}

// Whether an item is one the carried one may pass or land on: it moves, and in the carried one's own group.
function among(reach: SortableReach, from: number, index: number): boolean {
  return index !== from && reach.movable(index) && reach.group(index) === reach.group(from);
}

/**
 * Where the carried item would land: past every other item of its run whose middle its own middle has passed, and
 * past a joinable one only once its middle is through the whole stretch where it is over it.
 * `middle` is the carried item's middle in the coordinates its boxes were read in.
 */
export function landingPlace(boxes: SortableBox[], from: number, middle: number, reach: SortableReach): number {
  let to = from;

  boxes.forEach((box, index) => {
    if (!among(reach, from, index)) return;

    const centre = (box.top + box.bottom) / 2;
    const passed = reach.joins?.(from, index) ? joinSpan(box) : { top: centre, bottom: centre };

    if (index > from && middle > passed.bottom) to = Math.max(to, index);
    if (index < from && middle < passed.top) to = Math.min(to, index);
  });

  return to;
}

/** The place an arrow key moves the carried item to, or where it stands where no place of its run lies that way. */
export function steppedPlace(count: number, from: number, at: number, step: -1 | 1, reach: SortableReach): number {
  for (let next = at + step; next >= 0 && next < count; next += step) {
    if (next === from || among(reach, from, next)) return next;
  }

  return at;
}

/**
 * How far every item the carried one passes slides to make room: the carried item's own height and the space that
 * stands after it, so the gap it leaves moves whole.
 */
export function roomOf(boxes: SortableBox[], from: number): number {
  const own = boxes[from];

  if (own === undefined) return 0;

  const after = boxes[from + 1];
  const before = boxes[from - 1];
  const space = after !== undefined ? after.top - own.bottom : before !== undefined ? own.top - before.bottom : 0;

  return own.bottom - own.top + Math.max(0, space);
}

/** How far an item slides while the item at `from` would land at `to`: up or down by the room, or not at all. */
export function slideOf(index: number, from: number, to: number, room: number): number {
  if (from < to && index > from && index <= to) return -room;
  if (from > to && index >= to && index < from) return room;

  return 0;
}

/** Where the carried item's top settles once it lands at `to`, in the coordinates its boxes were read in. */
export function settledTop(boxes: SortableBox[], from: number, to: number): number {
  const own = boxes[from]!;
  const onto = boxes[to]!;

  if (to > from) return onto.bottom - (own.bottom - own.top);
  if (to < from) return onto.top;

  return own.top;
}

/** How far the box that scrolls the list scrolls this frame for a pointer at `y`: faster the nearer its edge. */
export function edgeScroll(edge: SortableBox, y: number): number {
  const above = y - edge.top;
  const below = edge.bottom - y;

  if (above < SORTABLE_EDGE_PX) return -Math.min(SORTABLE_SCROLL_MOST_PX, (SORTABLE_EDGE_PX - above) / 2);
  if (below < SORTABLE_EDGE_PX) return Math.min(SORTABLE_SCROLL_MOST_PX, (SORTABLE_EDGE_PX - below) / 2);

  return 0;
}

/** Where the carried item's top is drawn for a wish of `top`: never past the list's first item or its last. */
export function carriedTop(boxes: SortableBox[], from: number, top: number): number {
  const own = boxes[from]!;
  const lowest = boxes[boxes.length - 1]!.bottom - (own.bottom - own.top);

  return Math.min(lowest, Math.max(boxes[0]!.top, top));
}

/** An edge step cut to how far the list's end still lies past that edge of the box, none where it is in view. */
export function stepWithin(step: number, list: SortableBox, edge: SortableBox): number {
  if (step > 0) return Math.min(step, Math.max(0, list.bottom - edge.bottom));
  if (step < 0) return Math.max(step, Math.min(0, list.top - edge.top));

  return 0;
}

/** The items in the order a move just set, by their keys, until the host's own items stand in it. */
export function inOrder<T>(items: T[], keys: unknown[] | null, keyOf: (item: T) => unknown): T[] {
  if (keys === null) return items;

  const byKey = new Map(items.map((item) => [keyOf(item), item]));
  const placed = keys.flatMap((key) => (byKey.has(key) ? [byKey.get(key)!] : []));

  return [...placed, ...items.filter((item) => !keys.includes(keyOf(item)))];
}

/** What a list's handle reads of the list it stands in. */
export interface SortableHandleContext {
  // Whether the item at a place stands a handle at all.
  movable: (index: number) => boolean;
  // The name the handle carries its item by.
  label: (index: number) => string;
  // Whether the item at a place is the one carried now, and by the keys.
  carried: (index: number) => "pointer" | "keys" | null;
  // Whether the handle at a place is held down by a pointer that has not yet carried anything.
  pressed: (index: number) => boolean;
  press: (index: number, event: PointerEvent) => void;
  key: (index: number, event: KeyboardEvent) => void;
  blur: (index: number) => void;
}

/** How a `SortableHandle` reaches the `SortableList` it stands in. */
export const SORTABLE_HANDLE: InjectionKey<SortableHandleContext> = Symbol("sortable-handle");
