<template>
  <!-- The line parting two regions (`docs/components.md`, "Parting two regions"), in the shared
       splitter's look. It takes the line's own pixel in the layout and draws its grab room over the
       regions beside it; the host names it and places it. A press holds the pointer until the release,
       wherever that happens, and the mark the drag sets on the page's root is what the stylesheet keeps
       every frame from taking the pointer by. A mouse press gives it no focus, so only the keyboard
       fills its grab room. -->
  <div
    role="separator"
    tabindex="0"
    :class="SPLIT_HANDLE"
    :aria-label="props.label"
    :aria-orientation="props.orientation === 'horizontal' ? 'vertical' : 'horizontal'"
    :aria-valuenow="bounded ? props.size : undefined"
    :aria-valuemin="bounded ? props.min : undefined"
    :aria-valuemax="bounded && Number.isFinite(props.max) ? props.max : undefined"
    :data-orientation="props.orientation"
    :data-state="dragging ? 'drag' : 'inactive'"
    data-split-handle
    @pointerdown="hold"
    @mousedown.prevent
    @keydown="press"
  />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";

import { SPLIT_HANDLE } from "../domain/side-parts";

const props = withDefaults(
  defineProps<{
    // What the line parts, in the host's words.
    label: string;
    // How the two regions stand: side by side, the line upright between them, or stacked.
    orientation?: "horizontal" | "vertical";
    // The sized region's size in pixels; left unbound, the host sizes the region itself.
    size?: number;
    min?: number;
    max?: number;
    // Whether the sized region stands before the line or after it, in the page's reading order.
    sized?: "before" | "after";
    // How far one arrow press moves the line, in pixels.
    step?: number;
  }>(),
  { orientation: "horizontal", size: undefined, min: 0, max: Number.POSITIVE_INFINITY, sized: "before", step: 16 }
);

const emit = defineEmits<{
  "update:size": [size: number];
  // A drag begins (true) or ends (false).
  dragging: [dragging: boolean];
  // An arrow press, as the pixels the line moves along the screen's axis, told after the size it set.
  nudge: [by: number];
}>();

const dragging = ref(false);
// The page's root carries the drag's direction while a handle is dragged, and the stylesheet's shield reads it
// there alone: a rule that asked the whole page whether some handle is dragged would be asked again at every
// change of any element's state, and restyle the whole page each time.
const DRAG_MARK = "data-split-drag";
let marked: Document | null = null;
const bounded = computed(() => props.size !== undefined);

function clamp(size: number): number {
  return Math.round(Math.min(props.max, Math.max(props.min, size)));
}

// How a move along the screen's axis changes the sized region: growing it where the region stands
// before the line in the screen's own direction.
function sign(handle: HTMLElement): number {
  const mirrored = props.orientation === "horizontal" && getComputedStyle(handle).direction === "rtl";

  return (props.sized === "after") !== mirrored ? -1 : 1;
}

function hold(event: PointerEvent): void {
  if (event.button > 0 || dragging.value) {
    return;
  }

  const handle = event.currentTarget as HTMLElement;
  const along = (moved: PointerEvent): number => (props.orientation === "horizontal" ? moved.clientX : moved.clientY);
  const from = along(event);
  const start = props.size;
  const turn = sign(handle);

  const move = (moved: PointerEvent): void => {
    if (start !== undefined) {
      emit("update:size", clamp(start + (along(moved) - from) * turn));
    }
  };

  const end = (): void => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", end);
    handle.removeEventListener("pointercancel", end);
    handle.removeEventListener("lostpointercapture", end);

    if (dragging.value) {
      dragging.value = false;
      unmark();
      emit("dragging", false);
    }
  };

  try {
    handle.setPointerCapture(event.pointerId);
  } catch {
    // A pointer the browser no longer tracks is followed by the moves the handle still hears.
  }

  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
  handle.addEventListener("lostpointercapture", end);
  dragging.value = true;
  handle.ownerDocument.documentElement.setAttribute(DRAG_MARK, props.orientation);
  marked = handle.ownerDocument;
  emit("dragging", true);
}

function unmark(): void {
  marked?.documentElement.removeAttribute(DRAG_MARK);
  marked = null;
}

// A handle taken away mid-drag leaves no shield behind.
onBeforeUnmount(unmark);

const KEYS: Record<"horizontal" | "vertical", Record<string, number>> = {
  horizontal: { ArrowLeft: -1, ArrowRight: 1 },
  vertical: { ArrowUp: -1, ArrowDown: 1 }
};

function press(event: KeyboardEvent): void {
  const way = KEYS[props.orientation][event.key];

  if (way === undefined) {
    return;
  }

  event.preventDefault();

  const by = way * props.step;

  if (props.size !== undefined) {
    emit("update:size", clamp(props.size + by * sign(event.currentTarget as HTMLElement)));
  }

  emit("nudge", by);
}
</script>

<style src="../assets/css/split-handle.css"></style>
