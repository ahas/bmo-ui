<template>
  <!-- The still of a video player, the size a message holds (`docs/components.md`, "The video player"): the
       first frame, a play mark over its middle and the length at its top corner, with no corners or edge of its
       own, so the box it stands in cuts it. Its shape stands from the first frame where the host knows it, no
       taller than the cap. A press opens the full player, its slot, large over the screen. -->
  <button
    v-bind="$attrs"
    type="button"
    data-video-still
    class="group focus-inset relative block w-full cursor-pointer overflow-hidden bg-black text-white"
    :aria-label="$t('common.aria.play_named', { name: props.title })"
    :aria-busy="framing"
    @click.stop="large = true"
  >
    <video
      :key="props.src"
      :src="firstFrameOf(props.src)"
      :poster="props.poster ?? undefined"
      preload="metadata"
      playsinline
      muted
      tabindex="-1"
      aria-hidden="true"
      data-video-frame
      class="pointer-events-none mx-auto block max-w-full"
      :class="stillStyle === null ? 'max-h-80 w-auto' : 'h-auto object-contain'"
      :style="stillStyle ?? undefined"
      @loadedmetadata="onStillMetadata"
      @error="stillFailed = true"
    />
    <SkeletonBar v-if="framing" data-video-skeleton class="absolute inset-0 size-full rounded-none" />
    <p v-if="stillFailed" data-video-failed class="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center text-sm">{{ $t("common.error.video_failed") }}</p>
    <span
      v-else
      data-video-play
      aria-hidden="true"
      class="absolute inset-0 m-auto flex size-12 items-center justify-center rounded-md bg-black/60 transition-colors group-hover:bg-black/75 group-active:bg-black/90"
    >
      <UIcon name="i-material-symbols-play-arrow" class="size-8" />
    </span>
    <span v-if="length !== null" data-video-length aria-hidden="true" class="absolute start-1 top-1 rounded-sm bg-black/60 px-2 text-sm leading-5 tabular-nums">{{ playClock(length) }}</span>
  </button>

  <UModal v-model:open="large" :title="props.title" fullscreen :ui="{ body: 'flex min-h-0 flex-1 bg-black p-0 sm:p-0' }">
    <template #close="{ ui }">
      <ShellClose :class="ui.close({ class: 'static' })" @close="large = false" />
    </template>

    <template #body>
      <slot />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { knownLength, playClock } from "../domain/player";
import { firstFrameOf, stillBox } from "../domain/video";

import type { VideoShape } from "../domain/video";

interface Props {
  src: string;
  poster: string | null;
  title: string;
  shape: VideoShape | null;
}

defineOptions({ inheritAttrs: false });

const props = defineProps<Props>();

// Whether the full player is open over the screen.
const large = ref(false);
const length = ref<number | null>(null);
// The shape the file said, where the host did not know it.
const fileShape = ref<VideoShape | null>(null);
// Whether the file has said what it is, or refused to.
const stillRead = ref(false);
const stillFailed = ref(false);
// The picture keeps its place as a skeleton until its file first answers.
const framing = computed(() => !stillRead.value && !stillFailed.value);
const stillStyle = computed(() => stillBox(props.shape ?? fileShape.value));

// The still learns its length, and its shape where the host did not give one, from what the file says first.
function onStillMetadata(event: Event): void {
  const element = event.target as HTMLVideoElement;

  stillRead.value = true;
  length.value = knownLength(element.duration);

  if (element.videoWidth > 0 && element.videoHeight > 0) fileShape.value = { width: element.videoWidth, height: element.videoHeight };
}

watch(
  () => props.src,
  () => {
    length.value = null;
    fileShape.value = null;
    stillRead.value = false;
    stillFailed.value = false;
  }
);
</script>
