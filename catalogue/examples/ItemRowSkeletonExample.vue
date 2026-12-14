<template>
  <ContentSkeleton v-if="loading" :rows="3" list-class="flex flex-col gap-1" :label="t('notes.status.loading_items')">
    <ItemRowSkeleton />
  </ContentSkeleton>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const loading = ref(true);
</script>
