<template>
  <UInput v-model="query" icon="i-material-symbols-search" :placeholder="t('notes.placeholder.search')" />
  <ul class="flex flex-col gap-1">
    <li v-for="row in rows" :key="row.task.id">
      <ItemRow :id="row.task.id" :title="row.task.title" :query="query" :match="row.match" @open="opened = $event">
        <template #lead>
          <UIcon name="i-material-symbols-radio-button-unchecked" class="mt-0.5 size-4 text-muted" />
        </template>
        <template #actions>
          <IconButton icon="i-material-symbols-close" size="sm" :label="t('notes.action.remove')" @click="remove(row.task.id)" />
        </template>
        <template #lines>
          <p v-if="row.task.waits" key="waits" class="pt-1 text-sm break-words text-muted">{{ row.task.waits }}</p>
        </template>
        <template #chips>
          <UBadge color="neutral" variant="subtle" size="sm">{{ row.task.state }}</UBadge>
        </template>
      </ItemRow>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import { countLocale } from "../../app/domain/numbers";
import { matchFields } from "../../shared/search";

const { t } = useI18n();
const query = ref("");
const opened = ref<number | string | null>(null);
const tasks = ref([
  { id: 12, title: "Read the report and answer the questions", body: "Due at the end of the week.", state: "Waiting", waits: "Waiting for the report to arrive." },
  { id: 13, title: "Plan the week", body: "Bread, tea and paper.", state: "Open", waits: "" }
]);

const rows = computed(() =>
  tasks.value.flatMap((task) => {
    const match = matchFields(
      [
        { label: t("notes.label.number"), text: `#${task.id}`, shown: true },
        { label: t("notes.label.title"), text: task.title, shown: true },
        { label: t("notes.label.body"), text: task.body, shown: false }
      ],
      query.value,
      countLocale()
    );

    return query.value === "" || match !== null ? [{ task, match }] : [];
  })
);

function remove(id: number): void {
  tasks.value = tasks.value.filter((task) => task.id !== id);
}
</script>
