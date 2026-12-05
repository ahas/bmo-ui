<template>
  <!-- The library's tooltip as a screen writes it, by the library's own name (`docs/components.md`,
       "Tooltips"), with what a finger, which has no hover, needs: a finger resting on what it stands on
       brings it up by the layer's one held finger, and lifting presses nothing; the next touch anywhere
       puts it away, and so does the resting finger moving on past the held finger's distance while it is
       still down. A pointer and the keyboard bring it up the library's own way. -->
  <LibraryTooltip v-bind="$attrs" v-model:open="shown" :disabled="props.disabled" :data-held-tip="id">
    <template v-for="(_, name) in $slots" #[name]="scope">
      <slot :name="name" v-bind="scope ?? {}" />
    </template>
  </LibraryTooltip>
</template>

<script setup lang="ts">
import LibraryTooltip from "@nuxt/ui/components/Tooltip.vue";

import { holdSelection, pressTravelled, useLongPress } from "../domain/longpress";

import type { TouchPoint } from "../domain/longpress";

interface Props {
  disabled?: boolean;
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), { disabled: false });
const open = defineModel<boolean>("open", { default: false });
const attrs = useAttrs();
const slots = useSlots();

// What it stands on is the library's trigger, drawn by the caller's slot; it carries this mark, which
// the library hands on to it with every other attribute, so it is found where it was drawn.
const id = useId();
const trigger = shallowRef<HTMLElement | null>(null);

function findTrigger(): void {
  const found = document.querySelector(`[data-held-tip="${CSS.escape(id)}"]`);

  trigger.value = found instanceof HTMLElement ? found : null;
}

onMounted(findTrigger);
onUpdated(findTrigger);

// From a finger's hold until the click its lift ends in: that click presses nothing, and the library's
// own reading of the lift, the finger leaving what it stands on, does not put the tooltip away.
let lifting = false;

const shown = computed({
  get: () => open.value,
  set: (value: boolean) => {
    if (!value && lifting) return;

    open.value = value;
  }
});

// Words the library would show; with none it brings up nothing, and a finger holds nothing.
function hasWords(): boolean {
  const kbds = attrs.kbds;

  return Boolean(attrs.text) || (Array.isArray(kbds) && kbds.length > 0) || slots.content !== undefined;
}

let leaveRest: () => void = () => undefined;

function putAway(): void {
  leaveRest();
  lifting = false;
  open.value = false;
  document.removeEventListener("pointerdown", putAway, true);
  document.removeEventListener("click", onLift, true);
}

function onLift(event: MouseEvent): void {
  document.removeEventListener("click", onLift, true);

  if (!lifting) return;

  lifting = false;
  event.preventDefault();
  event.stopPropagation();
}

// The finger that rested goes on being read until it lifts: one that moves on past the held finger's
// own distance is dragging what it rested on, so the tooltip goes at once and that finger's lift is the
// drag's.
function followRest(at: TouchPoint): void {
  const moved = (event: PointerEvent): void => {
    if (event.pointerType !== "mouse" && pressTravelled(at, { x: event.clientX, y: event.clientY })) putAway();
  };
  const leave = (): void => {
    document.removeEventListener("pointermove", moved, true);
    document.removeEventListener("pointerup", leave, true);
    document.removeEventListener("pointercancel", leave, true);
    leaveRest = () => undefined;
  };

  leaveRest();
  leaveRest = leave;
  document.addEventListener("pointermove", moved, { capture: true, passive: true });
  document.addEventListener("pointerup", leave, true);
  document.addEventListener("pointercancel", leave, true);
}

// While a finger rests on it, the phone's own selection and its own long press menu stay off it, so the
// hold is the layer's.
function rest(element: HTMLElement): void {
  const refuseMenu = (event: MouseEvent): void => {
    if (event.isTrusted && event.target instanceof Node && element.contains(event.target)) event.preventDefault();
  };
  const lift = (): void => {
    holdSelection(element, false);
    document.removeEventListener("contextmenu", refuseMenu, true);
    document.removeEventListener("touchend", lift, true);
    document.removeEventListener("touchcancel", lift, true);
  };

  holdSelection(element, true);
  document.addEventListener("contextmenu", refuseMenu, { capture: true });
  document.addEventListener("touchend", lift, { capture: true, passive: true });
  document.addEventListener("touchcancel", lift, { capture: true, passive: true });
}

useLongPress({
  surface: () => (props.disabled ? null : trigger.value),
  press: (_target, at) => {
    const element = trigger.value;

    if (element === null || !hasWords()) return null;

    rest(element);

    return () => {
      open.value = true;
      lifting = true;
      followRest(at);
      document.addEventListener("pointerdown", putAway, { capture: true, once: true });
      document.addEventListener("click", onLift, { capture: true });
    };
  }
});

// Switched off while it stands, it goes at once, as when what it stands on starts to be dragged.
watch(
  () => props.disabled,
  (off) => {
    if (off && open.value) putAway();
  }
);

onBeforeUnmount(() => {
  leaveRest();
  document.removeEventListener("pointerdown", putAway, true);
  document.removeEventListener("click", onLift, true);
});
</script>
