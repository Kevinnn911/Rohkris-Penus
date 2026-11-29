<!-- File: app/components/ui/CardGridSkeleton.vue -->
<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    count?: number;
  }>(),
  {
    count: 6,
  },
);
</script>

<template>
  <div
    class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
    role="status"
    aria-label="Memuat data"
  >
    <UiEventCardSkeleton v-for="index in props.count" :key="index" />
    <span class="sr-only">Memuat&hellip;</span>
  </div>
</template>
