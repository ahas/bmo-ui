// How an item of a moving list comes and goes (`docs/design.md`, "Motion"): by its box alone, along
// the list's own axis, never by a fade. An item that comes unfolds from nothing where it lands, one
// that goes folds to nothing where it stood, and the items around it close up as it does. The hooks
// hand the item its sizes; the list's stylesheet names how long the change takes and how it eases,
// and the list waits for that transition to end, since each hook takes the element alone.
//
// The axis is the list's own layout: a flex row lays its items out sideways, so they fold sideways;
// every other list is a column. A box keeps its padding and border under any size of its own, so
// folding means those too, on the axis's two sides. What stands between two items — the list's gap,
// or a margin an item carries, an overlap drawn as a negative one included — is taken back by the
// folding item's margins on the axis, so the items around it end where they would have stood
// without it. What the item shows stays laid out at its full size throughout, clipped by the box.
//
// A column may instead fold its neighbours together: the items of one change that stand side by side
// and go the same way, a lone one included, keep their boxes and places, one line clips them all from
// the bottom up, and the last of them takes back the room of the whole run with its margin, so what
// follows rides on that line. A run opened again while it folds unfolds from where the line stands.

import type { TransitionGroupProps } from "vue";

type Side = "Top" | "Bottom" | "InlineStart" | "InlineEnd";

// One axis of a list: the size an item has along it, and its two sides in the order the list's
// items follow one another, the leading side being the one the item before it stands on.
interface Axis {
  size: "height" | "width";
  measure: (item: HTMLElement) => number;
  gap: (list: CSSStyleDeclaration) => string;
  leading: Side;
  trailing: Side;
}

type Fold = Record<string, string>;

const COLUMN: Axis = { size: "height", measure: (item) => item.offsetHeight, gap: (list) => list.rowGap, leading: "Top", trailing: "Bottom" };
const COLUMN_REVERSED: Axis = { ...COLUMN, leading: "Bottom", trailing: "Top" };
const ROW: Axis = { size: "width", measure: (item) => item.offsetWidth, gap: (list) => list.columnGap, leading: "InlineStart", trailing: "InlineEnd" };
const ROW_REVERSED: Axis = { ...ROW, leading: "InlineEnd", trailing: "InlineStart" };

function axisOf(list: Element | null): Axis {
  if (list === null) {
    return COLUMN;
  }

  const style = getComputedStyle(list);
  const flex = style.display === "flex" || style.display === "inline-flex";

  switch (flex ? style.flexDirection : "column") {
    case "row":
      return ROW;
    case "row-reverse":
      return ROW_REVERSED;
    case "column-reverse":
      return COLUMN_REVERSED;
    default:
      return COLUMN;
  }
}

// Everything a fold sets on an item: its size along the axis, and its padding, border and margin
// on the axis's two sides.
function folding(axis: Axis): { box: string[]; leadingMargin: string; trailingMargin: string } {
  const sides = [axis.leading, axis.trailing];

  return {
    box: [axis.size, ...sides.flatMap((side) => [`padding${side}`, `border${side}Width`])],
    leadingMargin: `margin${axis.leading}`,
    trailingMargin: `margin${axis.trailing}`
  };
}

// Every value a fold sets, handed back to the stylesheet.
function standing(axis: Axis): Fold {
  const { box, leadingMargin, trailingMargin } = folding(axis);

  return Object.fromEntries([...box, leadingMargin, trailingMargin].map((key) => [key, ""]));
}

function folded(axis: Axis, item: HTMLElement, gap: number): Fold {
  const { box, leadingMargin, trailingMargin } = folding(axis);
  const at = (leading: number, trailing: number): Fold => ({
    ...Object.fromEntries(box.map((key) => [key, "0px"])),
    [leadingMargin]: `${leading}px`,
    [trailingMargin]: `${trailing}px`
  });

  // With an item before it, the list keeps the space before the one after it, so the folding item
  // gives back the gap before it and sets its own margins aside.
  if (item.previousElementSibling !== null) {
    return at(-gap, 0);
  }

  const next = item.nextElementSibling;

  if (next === null) {
    return at(0, 0);
  }

  // Standing first, it gives back the space after it: the gap, and the leading margin of the item
  // after it, which that item sets aside once it stands first.
  const nextStyle = getComputedStyle(next) as unknown as Record<string, string>;
  const nextLeading = Number.parseFloat(nextStyle[leadingMargin] ?? "") || 0;

  return at(0, -(gap + nextLeading));
}

// What an item stands at with nothing of it left, along its list's axis.
function foldOf(item: HTMLElement): { axis: Axis; fold: Fold } {
  const list = item.parentElement;
  const axis = axisOf(list);
  const gap = list === null ? 0 : Number.parseFloat(axis.gap(getComputedStyle(list))) || 0;

  return { axis, fold: folded(axis, item, gap) };
}

// Whether an item came as part of the list filling or lengthening: every item after it came with it, as the first
// page read into an empty list and the next page put at its end do, and none of the items the list held goes in the
// same change, since a change that takes items away as it brings others is a filter or a search changing what the
// list holds. The items coming in one change all carry the group's enter class, or the mark the hook left on the
// ones it already let stand, by the time each of them is handed here; an item going carries the leave class.
export function cameWithTheRest(item: Element): boolean {
  for (let after = item.nextElementSibling; after !== null; after = after.nextElementSibling) {
    if (!cameNow(after)) return false;
  }

  return !Array.from(item.parentElement?.children ?? []).some(leaving);
}

// The mark an item that came with the rest keeps until the next frame: the group hands the items of one change to
// its hook one by one, the last first, and a sibling already let stand still counts as coming with it.
const CAME = "bmo-list-came";

// Whether an item comes in this very change: still carrying the group's enter class, or already let stand by the
// hook a moment before.
function cameNow(item: Element): boolean {
  return item.classList.contains("bmo-list-enter-active") || item.classList.contains(CAME);
}

// Whether an item is on its way out of the list: it stands in it only while it folds.
function leaving(item: Element): boolean {
  return item.classList.contains("bmo-list-leave-active");
}

// Called with the item just put in at its full size: it starts from nothing and grows back to that.
// It is put at nothing with no transition running, since a padding sent to nothing and straight back
// would only reverse a movement just begun, which the browser cuts as short as that movement had run.
// It takes one argument alone: a hook naming a second would have Vue wait on that callback rather than on the
// stylesheet's own transition ending.
export function unfoldItem(element: Element): void {
  const item = element as HTMLElement;
  const { axis, fold } = foldOf(item);
  const size = axis.measure(item);

  item.style.transition = "none";
  Object.assign(item.style, fold);
  void item.offsetHeight;
  item.style.transition = "";
  Object.assign(item.style, standing(axis));
  item.style[axis.size] = `${size}px`;
}

// Called with the item just put in a list read a page at a time (docs/design.md, "Motion"): one that came with the
// rest, as a page filling or lengthening the list, stands where it lands from its first frame with no movement and
// no fade, since a list read in is a list that stands, not items added to it; any other unfolds. A standing item is
// left at its own size and stops reading as coming at once, so a change right after it judges it as standing.
export function standOrUnfoldItem(element: Element): void {
  if (cameWithTheRest(element)) {
    stand(element);
  } else {
    unfoldItem(element);
  }
}

function stand(element: Element): void {
  element.classList.remove("bmo-list-enter-from", "bmo-list-enter-active", "bmo-list-enter-to");
  element.classList.add(CAME);
  requestAnimationFrame(() => element.classList.remove(CAME));
}

// Whether an item is still coming or going.
function onTheMove(item: Element): boolean {
  return item.classList.contains("bmo-list-enter-active") || leaving(item);
}

// Where each item of a list stands within the list's own box, so a list the page moves as a whole moves none of
// its items.
function placesIn(list: Element): Map<Element, { x: number; y: number }> {
  const box = list.getBoundingClientRect();

  return new Map(
    Array.from(list.children).map((item) => {
      const at = item.getBoundingClientRect();

      return [item, { x: at.left - box.left, y: at.top - box.top }];
    })
  );
}

// An item that stayed slid from where it stood in its list to where it stands now: it is put back where it
// was with no transition running, then let go under the list's move class.
function slide(item: HTMLElement, dx: number, dy: number): void {
  item.style.transition = "none";
  item.style.transform = `translate(${dx}px, ${dy}px)`;
  void item.offsetHeight;
  item.style.transition = "";
  item.classList.add("bmo-list-move");
  item.style.transform = "";

  const done = (event: TransitionEvent): void => {
    if (event.target !== item || event.propertyName !== "transform") return;

    item.removeEventListener("transitionend", done);
    item.classList.remove("bmo-list-move");
  };

  item.addEventListener("transitionend", done);
}

// Whether the items standing before and after a change, neither coming nor going, follow one another as they did.
function keepOrder(before: Map<Element, unknown>, after: Map<Element, unknown>): boolean {
  const kept = (item: Element) => before.has(item) && after.has(item) && !onTheMove(item);
  const order = [...before.keys()].filter(kept);

  return [...after.keys()].filter(kept).every((item, index) => item === order[index]);
}

/**
 * The slides of a moving list's items, judged by where each stands within the list rather than on the page
 * (docs/design.md, "Motion"): read where they stand before a change with `before`, and slide the ones that stayed
 * and changed place with `after`. An item coming or going is the enter and leave hooks' and slides here never,
 * and a change made while some are still on their way slides only where the others changed their order.
 */
export function listSlides(list: () => Element | null): { before: () => void; after: () => void } {
  let places = new Map<Element, { x: number; y: number }>();
  let riding = false;

  return {
    before: () => {
      const element = list();

      riding = element !== null && Array.from(element.children).some(onTheMove);
      places = element === null ? new Map() : placesIn(element);
    },
    after: () => {
      const element = list();

      if (element === null) return;

      const stands = placesIn(element);

      // While items come or go, those keeping their order are only being carried by that movement.
      if (riding && keepOrder(places, stands)) return;

      for (const [item, now] of stands) {
        const was = places.get(item);

        if (was === undefined || onTheMove(item)) continue;

        const dx = was.x - now.x;
        const dy = was.y - now.y;

        if (dx !== 0 || dy !== 0) slide(item as HTMLElement, dx, dy);
      }
    }
  };
}

// Called once it has unfolded: it is left to its own size again, on either axis.
export function settleItem(element: Element): void {
  const item = element as HTMLElement;

  Object.assign(item.style, standing(COLUMN), standing(ROW), { clipPath: "" });
  item.style.removeProperty(FOLDED);
  item.classList.remove(RUN);
}

// Called with the item about to go: it shrinks to nothing from the size it stands at now.
export function foldItem(element: Element): void {
  const item = element as HTMLElement;
  const { axis, fold } = foldOf(item);

  item.style[axis.size] = `${axis.measure(item)}px`;
  void item.offsetHeight;
  Object.assign(item.style, fold);
}

// The mark of an item moving as part of a run, which the list's stylesheet reads off the list.
const RUN = "bmo-list-run";

// The collected items that stand side by side, each run in the list's order.
function runsOf(items: HTMLElement[]): HTMLElement[][] {
  const collected = new Set<Element>(items);

  return items
    .filter((item) => item.previousElementSibling === null || !collected.has(item.previousElementSibling))
    .map((first) => {
      const run = [first];

      for (let next = first.nextElementSibling; next !== null && collected.has(next); next = next.nextElementSibling) {
        run.push(next as HTMLElement);
      }

      return run;
    });
}

// How much of its run an item has folded away, from none to all: the one value its clip and the run's room follow.
const FOLDED = "--bmo-list-folded";

// What a run is clipped and drawn back by. Read off the layout's own offsets, which leave out a slide or a
// carry still moving an item.
interface RunFold {
  last: HTMLElement;
  // The room the run takes in the list, which the last item's trailing margin gives back.
  room: number;
  // Each item's clip, and the last item's trailing margin, both following the share folded.
  clips: { item: HTMLElement; clip: string }[];
  margin: string;
}

function runFold(run: HTMLElement[]): RunFold {
  const first = run[0]!;
  const last = run[run.length - 1]!;
  const list = first.parentElement!;
  const bottoms = run.map((item) => item.offsetTop + item.offsetHeight - first.offsetTop);
  const height = bottoms[bottoms.length - 1]!;
  const before = first.previousElementSibling;
  const after = last.nextElementSibling;
  const marginTop = (item: Element): number => Number.parseFloat(getComputedStyle(item).marginTop) || 0;
  const gap = before === null && after === null ? 0 : Number.parseFloat(getComputedStyle(list).rowGap) || 0;
  // A run standing first also gives back the leading margin of the item after it, as one item does.
  const following = before === null && after !== null ? marginTop(after) : 0;

  // A run still moving carries its own margin here, so the stylesheet's is read with that cleared.
  last.style.marginBottom = "";
  const own = Number.parseFloat(getComputedStyle(last).marginBottom) || 0;
  const room = height + gap + marginTop(first) + following + own;

  return {
    last,
    room,
    margin: `calc(${own}px - var(${FOLDED}) * ${room}px)`,
    clips: run.map((item, index) => ({ item, clip: `inset(0 0 calc(var(${FOLDED}) * ${height}px - ${height - bottoms[index]!}px) 0)` }))
  };
}

// A run on its way out, and the room it took.
interface GoingRun {
  items: HTMLElement[];
  room: number;
}

// Folds a run from where it stands now, so one still unfolding turns back from there.
function foldRun(items: HTMLElement[]): GoingRun {
  const { last, room, clips, margin } = runFold(items);

  for (const { item, clip } of clips) {
    item.classList.add(RUN);
    item.style.clipPath = clip;
    item.style.setProperty(FOLDED, "0");
  }

  last.style.marginBottom = margin;
  void last.offsetHeight;

  for (const { item } of clips) item.style.setProperty(FOLDED, "1");

  return { items, room };
}

// Unfolds a run from nothing, or from the room a run going from the same place still took.
function unfoldRun(items: HTMLElement[], left: number): void {
  const { last, room, clips, margin } = runFold(items);
  const folded = room > 0 ? Math.min(Math.max(1 - left / room, 0), 1) : 1;

  for (const { item, clip } of clips) {
    item.classList.add(RUN);
    item.style.transition = "none";
    item.style.clipPath = clip;
    item.style.setProperty(FOLDED, String(folded));
  }

  last.style.marginBottom = margin;
  void last.offsetHeight;

  for (const { item } of clips) {
    item.style.transition = "";
    item.style.setProperty(FOLDED, "0");
  }
}

// Moves what one change collected: each run of a column as one piece, an item of any other list by its own box.
function moveRuns(items: HTMLElement[], together: (run: HTMLElement[]) => void, alone: (item: Element) => void): void {
  for (const run of runsOf(items)) {
    if (axisOf(run[0]!.parentElement) === COLUMN) together(run);
    else run.forEach(alone);
  }
}

/**
 * The hooks of a moving list whose neighbouring items fold together. The group hands its items one at a time,
 * so the hooks only collect them, and `move`, called once the change stands in the page, moves them by runs.
 * `before`, called while the page still shows what stood before the change, reads how far each run going has
 * folded, since the group takes those items out as their keys come back.
 */
export function gatheredFolds(filling: () => "stands" | "unfolds"): { hooks: TransitionGroupProps; before: () => void; move: () => void } {
  let entering: HTMLElement[] = [];
  let leaving: HTMLElement[] = [];
  const going = new Set<GoingRun>();
  // The room each going run still takes, by the item it stands after.
  const left = new Map<Element | null, number>();

  return {
    hooks: {
      ...MOVING_LIST,
      onEnter: (element: Element) => {
        if (filling() === "stands" && cameWithTheRest(element)) stand(element);
        else entering.push(element as HTMLElement);
      },
      onLeave: (element: Element) => {
        leaving.push(element as HTMLElement);
      },
      // The group takes each item out by a timer of its own, and the room of a run hangs on all of them
      // together: once one is gone, the rest of its run stands no longer either.
      onAfterLeave: (element: Element) => {
        for (const run of going) {
          if (!run.items.includes(element as HTMLElement)) continue;

          going.delete(run);

          for (const item of run.items) {
            if (item !== element) item.style.display = "none";
          }
        }
      }
    },
    before: () => {
      left.clear();

      for (const { items, room } of going) {
        const folded = Number.parseFloat(getComputedStyle(items[0]!).getPropertyValue(FOLDED)) || 0;

        left.set(items[0]!.previousElementSibling, room * (1 - folded));
      }
    },
    move: () => {
      moveRuns(entering, (run) => unfoldRun(run, left.get(run[0]!.previousElementSibling) ?? 0), unfoldItem);
      moveRuns(leaving, (run) => going.add(foldRun(run)), foldItem);
      entering = [];
      leaving = [];
    }
  };
}

// What a transition group is handed to move as a moving list read a page at a time: the list's
// stylesheet name and the three hooks, a page filling or lengthening it standing at once. `MovingList`
// hands it to its own group by default, and a list the component library draws itself is handed it
// where the library takes a transition group's props for its list.
export const MOVING_LIST = { name: "bmo-list", onEnter: standOrUnfoldItem, onAfterEnter: settleItem, onLeave: foldItem } as const satisfies TransitionGroupProps;

// The move class `MovingList` hands its group in place of the list's own, one no stylesheet moves, so the group
// slides nothing by where its items stand on the page and `listSlides` slides them by where they stand in the list.
export const NO_PAGE_MOVES = "bmo-list-unmoved";

// What the same transition group is handed to move a list whose every item is an arrival of its own:
// every item that comes unfolds, one put at its end included.
export const UNFOLDING_LIST = { ...MOVING_LIST, onEnter: unfoldItem } as const satisfies TransitionGroupProps;

// What the same transition group is handed while its list is to change at once: a name no stylesheet
// moves, and no hooks, so its items come, go and change places with no movement while it stays drawn.
export const STANDING_LIST = { name: "bmo-list-standing" } as const satisfies TransitionGroupProps;
