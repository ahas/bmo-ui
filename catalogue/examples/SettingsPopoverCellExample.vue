<template>
  <SettingsPopoverCell v-model:open="open" :label="t('notes.label.title')">
    <span class="truncate">{{ title }}</span>
    <template #content="{ close }">
      <UInput v-model="title" />
      <UButton :label="t('common.action.save')" @click="close" />
    </template>
  </SettingsPopoverCell>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const open = ref(false);
const title = ref("");
</script>
