<template>
  <SearchButton v-model="query" :label="t('notes.title.notes')" />
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const query = ref("");
</script>
