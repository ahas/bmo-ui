<template>
  <SettingsChoiceCell :value="order" :items="items" :label="t('notes.label.order')" :save="save">
    <span class="truncate">{{ items.find((one) => one.value === order)?.label }}</span>
  </SettingsChoiceCell>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const order = ref("newest");
const items = [
  { value: "newest", label: t("notes.label.newest") },
  { value: "oldest", label: t("notes.label.oldest") }
];

async function save(value: string | number): Promise<string | null> {
  order.value = String(value);

  return null;
}
</script>
