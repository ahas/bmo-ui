<template>
  <SortableList
    :items="steps"
    :item-key="(step) => step.id"
    :item-label="(step) => step.name"
    :movable="(step) => step.locked !== true"
    @move="move"
  >
    <template #row="{ item, index }">
      <div class="flex min-w-0 items-start gap-1 px-1 py-1">
        <SortableHandle :index="index" />
        <div class="min-w-0">
          <p class="truncate text-sm">{{ item.name }}</p>
          <p class="truncate text-sm text-muted">{{ item.detail }}</p>
        </div>
      </div>
    </template>
  </SortableList>
</template>

<script setup lang="ts">
import { ref } from "vue";

interface Step {
  id: number;
  name: string;
  detail: string;
  locked: boolean;
}

const steps = ref<Step[]>([
  { id: 1, name: "Final approval", detail: "Locked for sign-off", locked: true },
  { id: 2, name: "Write the intro", detail: "Needs the key figures", locked: false },
  { id: 3, name: "Ask for a read", detail: "Send to the editor", locked: false }
]);

function move(from: number, to: number): void {
  const [item] = steps.value.splice(from, 1);

  if (item) steps.value.splice(to, 0, item);
}
</script>
