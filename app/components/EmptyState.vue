<!-- The one line a place with nothing in it says, standing where its content would have stood: the
     host's words, muted, on one line, centred across the whole width of the container that would hold
     the content. The layer keeps no sentence of its own, so the screen hands the line its pack gives
     for that place, already read, and hands the other line where the reason differs. Whatever else an
     empty place shows stands beside this, drawn and lined up by the host.
     (`docs/components.md`, "An empty place".) -->
<template>
  <p data-empty-state class="w-full min-w-0 break-keep text-center text-sm text-muted">{{ props.text }}</p>
</template>

<script setup lang="ts">
interface Props {
  // The host's words for the place being empty, read from its pack.
  text: string;
}

const props = defineProps<Props>();
</script>
