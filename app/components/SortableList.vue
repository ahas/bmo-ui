<template>
  <!-- A list a person puts in order by each item's drag handle (docs/components.md, 「Sortable lists」). The carried
       item lifts where it stands and follows the pointer within the list's ends, its own place left an empty gap; the items it passes slide
       by its room to make way; a drop settles it into the gap, stands the new order and answers the move, and a drop
       outside the list or Escape flies it back and answers nothing. The list is a moving list, so the order a move
       stands takes over from where the carry left every item and nothing slides twice. A host may also let the
       carried item be let go on another, which answers the two instead of a move. -->
  <div ref="root" class="min-w-0" data-sortable-list>
    <MovingList :tag="props.tag" :filling="props.filling" :folding="props.folding" :class="props.listClass">
      <component
        :is="props.itemTag"
        v-for="(item, index) in shown"
        :key="props.itemKey(item)"
        :class="itemClass(index)"
        :style="itemStyle(index)"
        :data-sortable-index="index"
        :data-sortable-key="props.itemKey(item)"
        :data-sortable-carried="carry?.from === index ? '' : undefined"
        data-sortable-item
      >
        <slot name="row" :item="item" :index="index">
          <div class="flex min-w-0 items-center gap-1">
            <SortableHandle :index="index" />
            <div class="min-w-0 flex-1">
              <slot name="item" :item="item" :index="index" />
            </div>
          </div>
        </slot>
      </component>
    </MovingList>
    <p class="sr-only" role="status" aria-live="assertive">{{ said ? $t(said.key, said.params) : "" }}</p>
  </div>
</template>

<script setup lang="ts" generic="T">
import { computed, nextTick, onBeforeUnmount, provide, ref, watch } from "vue";

import MovingList from "./MovingList.vue";
import SortableHandle from "./SortableHandle.vue";
import { pressTravelled, useLongPress } from "../domain/longpress";
import {
  SORTABLE_DROP_SLACK_PX,
  SORTABLE_HANDLE,
  SORTABLE_START_PX,
  carriedTop,
  edgeScroll,
  inOrder,
  joinedPlace,
  landingPlace,
  roomOf,
  settledTop,
  slideOf,
  stepWithin,
  steppedPlace
} from "../domain/sortable";

import type { SortableBox, SortableReach } from "../domain/sortable";

const props = withDefaults(
  defineProps<{
    items: T[];
    itemKey: (item: T) => string | number;
    itemLabel: (item: T) => string;
    // Whether an item moves at all; one that does not stands no handle, never slides and is never landed on.
    movable?: (item: T) => boolean;
    // The group an item moves within; an item lands only among its own group.
    groupOf?: (item: T) => unknown;
    // While set, no carry starts: the host is busy with the order.
    disabled?: boolean;
    tag?: string;
    itemTag?: string;
    listClass?: unknown;
    filling?: "stands" | "unfolds";
    folding?: "each" | "together";
    // The move, from where to where in the items: its answer, where it is a promise, keeps the new order
    // standing until it settles.
    onMove?: (from: number, to: number) => unknown;
    // Whether an item carried by a pointer may be let go on another; it counts only beside `onJoin`.
    joins?: (item: T, onto: T) => boolean;
    // The join, from the carried item's place onto the other's: its answer, where it is a promise, keeps every
    // item standing where the carry left it until it settles.
    onJoin?: (from: number, onto: number) => unknown;
  }>(),
  { movable: undefined, groupOf: undefined, disabled: false, tag: "ul", itemTag: "li", listClass: undefined, filling: "stands", folding: "each", onMove: undefined, joins: undefined, onJoin: undefined }
);

const emit = defineEmits<{ carry: [carrying: boolean] }>();

defineSlots<{
  item?: (scope: { item: T; index: number }) => unknown;
  row?: (scope: { item: T; index: number }) => unknown;
}>();

// The item carried now: its key and where it came from, where it would land, the item it is over, by what, the
// boxes every item stood in as it lifted and the room the carried one takes, where the pointer holds it and where
// its top stands now (both in the coordinates the boxes were read in), whether it is on its way down, and whether
// it waits there on the host's answer to a join.
interface Carry {
  key: unknown;
  from: number;
  to: number;
  onto: number | null;
  by: "pointer" | "keys";
  boxes: SortableBox[];
  room: number;
  grip: number;
  top: number;
  landing: "set" | "back" | null;
  answering: boolean;
}

const root = ref<HTMLElement | null>(null);
const carry = ref<Carry | null>(null);
// The order a move set, by key, standing until the host's own answer to it has settled.
const preview = ref<unknown[] | null>(null);
// What the list last said to a reader of the screen, as a wording key and its values.
const said = ref<{ key: string; params: Record<string, string | number> } | null>(null);

const shown = computed(() => inOrder(props.items, preview.value, props.itemKey));

const reach: SortableReach = {
  movable: (index) => {
    const item = shown.value[index];

    return item !== undefined && (props.movable?.(item) ?? true);
  },
  group: (index) => {
    const item = shown.value[index];

    return item === undefined ? undefined : props.groupOf?.(item);
  },
  joins: (from, index) => {
    const item = shown.value[from];
    const onto = shown.value[index];

    return props.onJoin !== undefined && item !== undefined && onto !== undefined && (props.joins?.(item, onto) ?? false);
  }
};

// A press on a handle not yet carrying anything: where it went down and on which handle.
let pending: { index: number; x: number; y: number; pointer: number; touch: boolean; handle: Element } | null = null;
// The place whose handle that press holds down, which the handle shows as pressed until it carries or lets go.
const pressing = ref<number | null>(null);
// The pointer's height while it carries, the box that scrolls the list and where that box stood at the lift.
let pointerY = 0;
let scroller: HTMLElement | null = null;
let scrolledFrom = 0;
let frame = 0;

function list(): HTMLElement | null {
  return (root.value?.firstElementChild as HTMLElement | null) ?? null;
}

// The items standing in the list now, by their place; an item folding out of it is no longer one of them.
function elements(): HTMLElement[] {
  const places: HTMLElement[] = [];

  for (const element of list()?.querySelectorAll<HTMLElement>(":scope > [data-sortable-item]") ?? []) {
    if (!element.classList.contains("bmo-list-leave-active")) places[Number(element.dataset.sortableIndex)] = element;
  }

  return places;
}

function itemStyle(index: number): Record<string, string> {
  const shift = shiftOf(index);

  return shift === 0 ? {} : { translate: `0 ${shift}px` };
}

// How far an item stands from its own place while one is carried: the carried one wherever it is held, the ones it
// passed by the room it takes, every other not at all.
function shiftOf(index: number): number {
  const held = carry.value;

  if (held === null) return 0;
  if (index === held.from) return held.top - held.boxes[held.from]!.top;
  if (!reach.movable(index) || reach.group(index) !== reach.group(held.from)) return 0;

  return slideOf(index, held.from, held.to, held.room);
}

function itemClass(index: number): string {
  const held = carry.value;

  if (held === null) return "";

  if (index === held.from) {
    const gliding = held.by === "keys" || held.landing !== null ? " bmo-list-sort" : "";
    const look = held.onto === null ? "ring-1 ring-default" : "opacity-70 ring-2 ring-primary";

    return `relative z-10 rounded-md bg-default shadow-lg ${look}${gliding}`;
  }

  const sliding = reach.movable(index) && reach.group(index) === reach.group(held.from) ? "bmo-list-sort" : "";

  return index === held.onto ? `${sliding} rounded-md ring-2 ring-primary` : sliding;
}

function labelOf(index: number): string {
  const item = shown.value[index];

  return item === undefined ? "" : props.itemLabel(item);
}

function press(index: number, event: PointerEvent): void {
  if (event.button !== 0 || !event.isPrimary || carry.value !== null || pending !== null) return;
  if (props.disabled || preview.value !== null || !reach.movable(index)) return;

  // A mouse press would otherwise start selecting the words beside the handle.
  if (event.pointerType !== "touch") event.preventDefault();

  pending = {
    index,
    x: event.clientX,
    y: event.clientY,
    pointer: event.pointerId,
    touch: event.pointerType === "touch",
    handle: event.currentTarget as Element
  };
  pressing.value = index;
  listen();
}

// A finger picks the item up by the interface's one long press, held on the handle it went down on.
useLongPress({
  surface: () => root.value,
  press: (target) => {
    const held = pending;

    return held !== null && held.touch && held.handle.contains(target) ? () => pending === held && lift(held.index, held.y, "pointer") : null;
  }
});

function lift(index: number, y: number, by: Carry["by"]): void {
  const item = shown.value[index];

  if (item === undefined) return;

  const boxes: SortableBox[] = elements().map((element) => {
    const box = element.getBoundingClientRect();

    return { top: box.top, bottom: box.bottom };
  });
  const own = boxes[index];

  if (own === undefined) return;

  pending = null;
  pressing.value = null;
  scroller = scrollerOf(list());
  scrolledFrom = scroller.scrollTop;
  pointerY = y;
  carry.value = { key: props.itemKey(item), from: index, to: index, onto: null, by, boxes, room: roomOf(boxes, index), grip: y - own.top, top: own.top, landing: null, answering: false };
  said.value = { key: "common.status.item_picked", params: { name: labelOf(index) } };
  emit("carry", true);

  if (by === "pointer") frame = requestAnimationFrame(edgeFrame);
}

function moved(event: PointerEvent): void {
  if (pending !== null && carry.value === null) {
    if (event.pointerId !== pending.pointer) return;

    const at = { x: event.clientX, y: event.clientY };

    // A finger that travels before its hold fires is not carrying; a mouse or a pen that travels far enough is.
    if (pending.touch) {
      if (pressTravelled(pending, at)) stopListening();

      return;
    }

    if (Math.hypot(at.x - pending.x, at.y - pending.y) < SORTABLE_START_PX) return;

    lift(pending.index, pending.y, "pointer");
  }

  const held = carry.value;

  if (held === null || held.by !== "pointer" || held.landing !== null) return;

  pointerY = event.clientY;
  follow(held);
}

function scrolledSince(): number {
  return (scroller?.scrollTop ?? scrolledFrom) - scrolledFrom;
}

// The carried item stands under the pointer but inside the list; where it lands is read from the pointer itself,
// since an item held at an end has not passed the middle of an item as tall as it.
function follow(held: Carry): void {
  const own = held.boxes[held.from]!;
  const top = pointerY - held.grip + scrolledSince();
  const middle = top + (own.bottom - own.top) / 2;

  held.top = carriedTop(held.boxes, held.from, top);
  held.to = landingPlace(held.boxes, held.from, middle, reach);
  held.onto = joinedPlace(held.boxes, held.from, middle, reach);
}

// The box that scrolls the list, followed while the carried item stands near its edge.
function scrollerOf(start: HTMLElement | null): HTMLElement {
  for (let at = start; at !== null; at = at.parentElement) {
    const overflow = getComputedStyle(at).overflowY;

    if ((overflow === "auto" || overflow === "scroll") && at.scrollHeight > at.clientHeight) return at;
  }

  return document.scrollingElement as HTMLElement;
}

function edgeFrame(): void {
  const held = carry.value;

  if (held === null || held.by !== "pointer" || held.landing !== null || scroller === null) return;

  const page = scroller === document.scrollingElement;
  const box = page ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
  const scrolled = scrolledSince();
  const ends = { top: held.boxes[0]!.top - scrolled, bottom: held.boxes[held.boxes.length - 1]!.bottom - scrolled };
  const step = stepWithin(edgeScroll(box, pointerY), ends, box);

  if (step !== 0) {
    scroller.scrollTop += step;
    follow(held);
  }

  frame = requestAnimationFrame(edgeFrame);
}

function released(event: PointerEvent): void {
  if (pending !== null && event.pointerId !== pending.pointer) return;

  const held = carry.value;

  stopListening();

  if (held === null || held.by !== "pointer" || held.landing !== null) return;

  const box = list()?.getBoundingClientRect();
  const outside =
    box === undefined ||
    event.clientX < box.left - SORTABLE_DROP_SLACK_PX ||
    event.clientX > box.right + SORTABLE_DROP_SLACK_PX ||
    event.clientY < box.top - SORTABLE_DROP_SLACK_PX ||
    event.clientY > box.bottom + SORTABLE_DROP_SLACK_PX;

  if (outside) putBack();
  else setDown();
}

function cancelled(event: PointerEvent): void {
  if (pending !== null && event.pointerId !== pending.pointer) return;

  stopListening();

  if (carry.value !== null && carry.value.by === "pointer") putBack();
}

// Escape puts a carried item back, whichever hand carries it, and is spent there: a dialog around the list stays.
function escaped(event: KeyboardEvent): void {
  if (event.key !== "Escape") return;

  event.preventDefault();
  event.stopPropagation();

  if (carry.value === null) {
    stopListening();

    return;
  }

  putBack();
}

function listen(): void {
  window.addEventListener("pointermove", moved);
  window.addEventListener("pointerup", released);
  window.addEventListener("pointercancel", cancelled);
  window.addEventListener("keydown", escaped, true);
}

function stopListening(): void {
  pending = null;
  pressing.value = null;
  cancelAnimationFrame(frame);
  window.removeEventListener("pointermove", moved);
  window.removeEventListener("pointerup", released);
  window.removeEventListener("pointercancel", cancelled);
  window.removeEventListener("keydown", escaped, true);
}

// The carried item settles where the gap stands, or on the item it is over, and is answered once it is there.
function setDown(): void {
  const held = carry.value;

  if (held === null) return;

  held.landing = "set";
  held.top = held.onto === null ? settledTop(held.boxes, held.from, held.to) : held.boxes[held.onto]!.top;
  void landed(held, "set");
}

// The carried item flies back to its own place, and nothing is answered.
function putBack(): void {
  const held = carry.value;

  if (held === null) return;

  held.to = held.from;
  held.onto = null;
  held.landing = "back";
  held.top = held.boxes[held.from]!.top;
  void landed(held, "back");
}

// Waits for the carried item's own glide to its place, where one runs: none runs for a reader who asked for less
// motion, nor where it already stands there.
async function landed(held: Carry, how: "set" | "back"): Promise<void> {
  await nextTick();

  const element = elements()[held.from];
  const glide = element?.getAnimations?.().find((one) => (one as CSSTransition).transitionProperty === "translate");

  if (glide !== undefined) await glide.finished.catch(() => undefined);
  if (carry.value === held) finish(how);
}

function finish(how: "set" | "back"): void {
  const held = carry.value;

  if (held === null) return;

  if (how === "set" && held.onto !== null) {
    join(held, held.onto);

    return;
  }

  const name = labelOf(held.from);
  const { from, to, by, key } = held;

  stopListening();
  carry.value = null;
  emit("carry", false);

  if (how === "set" && from !== to) {
    const keys: unknown[] = shown.value.map((item) => props.itemKey(item));

    keys.splice(to, 0, ...keys.splice(from, 1));
    preview.value = keys;
    said.value = { key: "common.status.item_set_down", params: { name, place: to + 1 } };

    const answer = props.onMove?.(from, to);

    if (answer instanceof Promise) void answer.finally(() => (preview.value = null));
    else preview.value = null;
  } else {
    said.value = { key: "common.status.item_put_back", params: { name } };
  }

  if (by === "keys") void nextTick(() => handleOf(key)?.focus());
}

// Answers a join. While the host's answer is a promise the carry stays, so nothing jumps back and moves again.
function join(held: Carry, onto: number): void {
  stopListening();
  said.value = { key: "common.status.item_joined", params: { name: labelOf(held.from), onto: labelOf(onto) } };
  held.answering = true;
  emit("carry", false);

  const answer = props.onJoin?.(held.from, onto);
  const drop = () => {
    if (carry.value === held) carry.value = null;
  };

  if (answer instanceof Promise) void answer.finally(drop);
  else drop();
}

function handleOf(key: unknown): HTMLElement | null {
  return elements().find((element) => element.dataset.sortableKey === String(key))?.querySelector<HTMLElement>("[data-sortable-handle]") ?? null;
}

// The keyboard's carry: Space or Enter picks up and sets down, the arrows move a place at a time, Escape puts back.
function key(index: number, event: KeyboardEvent): void {
  const held = carry.value;

  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();

    if (held === null && !props.disabled && preview.value === null && reach.movable(index)) {
      const own = elements()[index]?.getBoundingClientRect();

      lift(index, own?.top ?? 0, "keys");
      window.addEventListener("keydown", escaped, true);
    } else if (held !== null && held.by === "keys" && held.landing === null) {
      finish("set");
    }

    return;
  }

  if (held === null || held.by !== "keys" || held.landing !== null) return;

  const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;

  if (step === 0) return;

  event.preventDefault();
  held.to = steppedPlace(shown.value.length, held.from, held.to, step, reach);
  held.top = settledTop(held.boxes, held.from, held.to);
  said.value = { key: "common.status.item_moved", params: { name: labelOf(held.from), place: held.to + 1, count: shown.value.length } };
}

// Taking the focus away from a handle carrying its item by the keys puts the item back.
function blur(index: number): void {
  const held = carry.value;

  if (held !== null && held.by === "keys" && held.from === index && held.landing === null) putBack();
}

provide(SORTABLE_HANDLE, {
  movable: (index) => reach.movable(index),
  label: labelOf,
  carried: (index) => (carry.value !== null && carry.value.from === index ? carry.value.by : null),
  pressed: (index) => pressing.value === index,
  press,
  key,
  blur
});

// Items the host changes under a carry take it away: the carried item no longer stands where it lifted. One waiting
// on a join goes with a change of which items stand where, which is the host standing the joined result.
watch(shown, (now, before) => {
  const held = carry.value;

  if (held === null) return;

  if (held.answering) {
    const same = now.length === before.length && now.every((item, at) => props.itemKey(item) === props.itemKey(before[at]!));

    if (!same) carry.value = null;

    return;
  }

  const item = now[held.from];

  if (item !== undefined && props.itemKey(item) === held.key) return;

  stopListening();
  carry.value = null;
  emit("carry", false);
});

onBeforeUnmount(() => {
  stopListening();

  if (carry.value !== null && !carry.value.answering) emit("carry", false);
});
</script>
