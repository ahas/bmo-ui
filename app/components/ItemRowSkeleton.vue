<template>
  <!-- The place an item row keeps while its list is being read: the row's own frame and leading column, its number
       and title on the line they stand on, and the chips under them, so a row landing in its place moves nothing. -->
  <div class="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-1 rounded-lg border border-default py-2 ps-1 pe-2">
    <div class="row-span-2 flex justify-center"><SkeletonBar class="size-6 rounded-sm" /></div>

    <div class="flex items-start gap-2">
      <div class="flex min-w-0 flex-1" :class="props.narrow ? 'flex-col' : 'items-start gap-2'">
        <SkeletonLine class="shrink-0" width="w-8" />
        <SkeletonLine :class="props.narrow ? 'w-3/5' : 'flex-1'" width="w-3/5" />
      </div>
      <SkeletonBar class="mt-0.5 size-4 shrink-0 rounded-sm" />
    </div>

    <div class="mt-1 flex h-5 items-center gap-1">
      <SkeletonBar class="h-5 w-12 rounded-sm" />
      <SkeletonBar class="h-5 w-16 rounded-sm" />
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  /** Whether the row it stands for puts its number on a line of its own. */
  narrow?: boolean;
}>(), { narrow: false });
</script>
