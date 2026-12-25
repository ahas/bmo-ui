<template>
  <DialogTabs v-model="tab" :tabs="tabs" :aria-label="t('notes.aria.note_tabs')">
    <template #body>
      <UTextarea v-model="body" class="w-full" />
    </template>
    <template #tags>
      <UInput v-model="tag" class="w-full" />
    </template>
  </DialogTabs>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const tab = ref("body");
const body = ref("");
const tag = ref("");
const tabs = [
  { value: "body", label: t("notes.label.body") },
  { value: "tags", label: t("notes.label.tags") }
];
</script>
