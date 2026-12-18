<template>
  <!-- A search with no room for its box (`docs/components.md`, "A search folded to a button"): an icon
       button that drops the field, which takes the focus as it opens. The words are the host's, so they
       stay as the field closes and the button stands marked while they narrow. -->
  <UPopover v-model:open="open" :content="{ align: 'start' }">
    <IconButton
      :label="$t('common.aria.search_named', { name: props.label })"
      :icon="SEARCH_ICON"
      :size="props.size"
      :color="searching ? 'primary' : 'neutral'"
      :variant="searching ? 'soft' : 'ghost'"
      :tip-disabled="open"
    />

    <template #content>
      <div class="p-2">
        <UInput
          v-bind="$attrs"
          v-model="words"
          :icon="SEARCH_ICON"
          :size="props.size"
          :placeholder="$t('common.placeholder.search')"
          :aria-label="$t('common.aria.search_named', { name: props.label })"
          class="w-72 max-w-[calc(100vw-2rem)]"
        />
      </div>
    </template>
  </UPopover>
</template>

<script setup lang="ts">
import { searchPhrase } from "../../shared/search";

import type { ButtonProps } from "@nuxt/ui";

interface Props {
  // The host's name for what is searched, in the button's name and the field's.
  label: string;
  // The size the button and the field both stand in.
  size?: ButtonProps["size"];
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), { size: undefined });

const words = defineModel<string>({ default: "" });

const SEARCH_ICON = "i-material-symbols-search";

const open = ref(false);

const searching = computed(() => searchPhrase(words.value) !== "");
</script>
