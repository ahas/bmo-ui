<template>
  <!-- The drag handle an item of a sortable list is carried by (docs/components.md, 「Sortable lists」): compact, its
       16px mark in a 24px box. The pointer picks the item up from it, a finger by the one long press, and once it
       holds the focus its keys carry the item a place at a time; its name says which item it carries. Where it has
       no item to carry (an item that never moves, a row standing under the list) it stands as the room one would
       take, so the words after it start on one line down the list. -->
  <button
    v-if="carries"
    type="button"
    class="flex size-6 shrink-0 touch-none items-center justify-center rounded-md text-muted select-none hover:bg-elevated hover:text-highlighted focus-inset"
    :class="carried === 'pointer' || pressed ? 'cursor-grabbing bg-accented text-highlighted' : 'cursor-grab'"
    :aria-label="$t('common.aria.move_named', { name: label })"
    :aria-pressed="carried === 'keys'"
    :data-tooltip="carried === null ? $t('common.aria.move_named', { name: label }) : undefined"
    data-sortable-handle
    @pointerdown="list!.press(props.index!, $event)"
    @keydown="list!.key(props.index!, $event)"
    @blur="list!.blur(props.index!)"
    @contextmenu.prevent
  >
    <UIcon name="i-material-symbols-drag-indicator" class="size-4" />
  </button>
  <span v-else class="size-6 shrink-0" aria-hidden="true" data-sortable-room />
</template>

<script setup lang="ts">
import { computed, inject } from "vue";

import { SORTABLE_HANDLE } from "../domain/sortable";

const props = defineProps<{
  // The place of the item it carries in its list, or none where it only keeps the room.
  index?: number;
}>();

const list = inject(SORTABLE_HANDLE, null);

const carries = computed(() => list !== null && props.index !== undefined && list.movable(props.index));
const label = computed(() => (list !== null && props.index !== undefined ? list.label(props.index) : ""));
const carried = computed(() => (list !== null && props.index !== undefined ? list.carried(props.index) : null));
const pressed = computed(() => list !== null && props.index !== undefined && list.pressed(props.index));
</script>
