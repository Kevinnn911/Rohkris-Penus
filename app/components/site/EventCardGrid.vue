<!-- File: app/components/site/EventCardGrid.vue -->
<script setup lang="ts">
import type { EventWithForm } from "#shared/types/db";

const props = defineProps<{
  events: EventWithForm[];
}>();
</script>

<template>
  <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
    <div v-for="event in props.events" :key="event.id" class="relative">
      <SiteEventCard :event="event" />
    </div>
  </div>
</template>
