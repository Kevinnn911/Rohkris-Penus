<!-- File: app/components/site/CoverImage.vue -->
<script setup lang="ts">
import { computed } from "vue";

import {
  coverImageStyle,
  parseCoverImageLayout,
  type CoverImageLayout,
} from "#shared/utils/cover-layout";

const props = withDefaults(
  defineProps<{
    src: string;
    alt: string;
    layout?: CoverImageLayout | string | null;
    loading?: "lazy" | "eager";
    hoverScale?: boolean;
  }>(),
  {
    layout: null,
    loading: "lazy",
    hoverScale: false,
  },
);

const parsed = computed(() => parseCoverImageLayout(props.layout));
const isContain = computed(() => parsed.value.fit === "contain");
const imgStyle = computed(() => coverImageStyle(parsed.value));
</script>

<template>
  <div
    :class="
      cn(
        'relative size-full overflow-hidden bg-navy-100',
        props.hoverScale && 'transition-transform duration-300 ease-out group-hover:scale-[1.03]',
      )
    "
  >
    <img
      v-if="isContain"
      :src="props.src"
      alt=""
      aria-hidden="true"
      :loading="props.loading"
      decoding="async"
      class="pointer-events-none absolute inset-0 size-full scale-110 select-none object-cover opacity-55 blur-xl saturate-110"
    >
    <img
      :src="props.src"
      :alt="props.alt"
      :loading="props.loading"
      decoding="async"
      :style="imgStyle"
      :class="
        cn(
          'relative z-[1] size-full',
          isContain ? 'object-contain drop-shadow-sm' : 'object-cover',
        )
      "
    >
  </div>
</template>
