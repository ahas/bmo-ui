<template>
  <div class="flex h-40 border border-default">
    <div class="shrink-0 overflow-hidden p-2 text-sm" :style="{ width: `${width}px` }">List</div>
    <SplitHandle v-model:size="width" label="List width" :min="96" :max="320" />
    <div class="min-w-0 flex-1 p-2 text-sm">Body</div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

const width = ref(160);
</script>
