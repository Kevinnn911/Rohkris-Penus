<!-- File: app/components/site/Tag.vue -->
<script setup lang="ts">
import type { TagTone } from "#shared/types/ui";

const props = defineProps<{
  tone: TagTone;
}>();
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex rounded-full px-2.5 py-1 text-[0.72rem] font-medium',
        TAG_TONE_CLASSES[props.tone],
      )
    "
  >
    <slot />
  </span>
</template>
