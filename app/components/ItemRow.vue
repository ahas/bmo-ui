<template>
  <!-- One item of a list of work (`docs/components.md`, "Item rows"): the row's frame, the leading column the host
       fills, and the item's own words. A row off screen skips its styling and layout until it comes near; the clip
       that skipping brings leaves more room outside the row than the keyboard's ring takes, its width and its gap,
       as a plain length: the browser takes no sum there. -->
  <div
    data-item-row
    class="relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-1 rounded-lg border border-default py-2 ps-1 pe-2 transition-colors hover:bg-elevated/50 active:bg-elevated/50 [content-visibility:auto] [contain-intrinsic-size:auto_4.5rem] [overflow-clip-margin:0.5rem]"
  >
    <div class="row-span-4 flex justify-center">
      <slot name="lead" />
    </div>

    <div class="flex items-start gap-2">
      <!-- The keyboard reaching it rings the whole row in the row's own corners, while a press is taken by the title
           line alone. The title gives way and wraps, so the chevron stays at the line's end however long it is. -->
      <button
        type="button"
        class="flex min-w-0 flex-1 items-start gap-2 text-start after:pointer-events-none after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-solid focus-visible:after:outline-offset-(--bmo-focus-gap)"
        @click="emit('open', props.id)"
      >
        <span class="flex min-w-0 flex-1" :class="props.narrow ? 'flex-col' : 'items-start gap-2'">
          <SearchText class="shrink-0 text-sm text-muted tabular-nums" :text="`#${props.id}`" :query="props.query" />
          <SearchText class="min-w-0 flex-1 text-sm text-highlighted [overflow-wrap:anywhere]" :text="props.title" :query="props.query" />
        </span>
        <UIcon name="i-material-symbols-chevron-right" class="mt-0.5 size-4 shrink-0 text-muted" />
      </button>
      <!-- A small button is taller than the title's line: drawn past it above and below, it stands centred on the
           line, as far from the row's end as from its top. -->
      <div v-if="$slots.actions" class="-my-1 -me-1 flex shrink-0 items-center gap-1">
        <slot name="actions" />
      </div>
    </div>

    <MovingList tag="div" filling="unfolds" class="flex flex-col" data-item-lines>
      <slot name="lines" />
    </MovingList>

    <div v-if="$slots.chips" class="mt-1 flex flex-wrap items-center gap-1">
      <slot name="chips" />
    </div>

    <SearchHit class="mt-1" :match="props.match" :query="props.query" />
  </div>
</template>

<script setup lang="ts">
import type { SearchMatch } from "../../shared/search";

interface Props {
  /** The item's number, shown before its title and sent by a press. */
  id: number | string;
  /** The item's title, in the reader's language. */
  title: string;
  /** The phrase the list was found with, marked where it stands. */
  query?: string;
  /** Whether the number takes a line of its own above the title. */
  narrow?: boolean;
  /** Where the search found the item, when that is in nothing the row shows. */
  match?: SearchMatch | null;
}

const props = withDefaults(defineProps<Props>(), { query: "", narrow: false, match: null });

const emit = defineEmits<{ open: [id: number | string] }>();

defineSlots<{ lead?(): unknown; actions?(): unknown; lines?(): unknown; chips?(): unknown }>();
</script>
