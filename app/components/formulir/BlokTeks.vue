<!-- File: app/components/formulir/BlokTeks.vue -->
<script setup lang="ts">
import type { TextBlock } from "#shared/types/forms";

defineProps<{
  item: TextBlock;
}>();
</script>

<template>
  <div class="border-l-2 border-gold-400 pl-4">
    <h3 class="text-lg font-semibold tracking-heading text-navy-950 [overflow-wrap:anywhere]">
      {{ item.title }}
    </h3>
    <p
      v-if="item.description"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ item.description }}
    </p>
  </div>
</template>
