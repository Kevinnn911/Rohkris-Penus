<!-- File: app/components/site/Kategori.vue -->
<script setup lang="ts">
import type { TagTone } from "#shared/types/ui";

const props = defineProps<{
  tone: TagTone;
}>();
</script>

<template>
  <SiteTag :tone="props.tone">
    <slot />
  </SiteTag>
</template>
