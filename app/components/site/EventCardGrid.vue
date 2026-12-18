<!-- File: app/components/site/EventCardGrid.vue -->
<script setup lang="ts">
import type { EventWithForm } from "#shared/types/db";

const props = defineProps<{
  events: EventWithForm[];
  nowIso?: string;
}>();
</script>

<template>
  <div v-if="props.events.length === 1" class="relative animate-fade-up">
    <SiteEventCard :event="props.events[0]!" :now-iso="props.nowIso" layout="horizontal" />
  </div>

  <div
    v-else
    :class="
      props.events.length === 2
        ? 'grid gap-5 sm:grid-cols-2'
        : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
    "
  >
    <div
      v-for="(event, index) in props.events"
      :key="event.id"
      class="relative animate-fade-up"
      :style="{ animationDelay: `${Math.min(index, 8) * 40}ms` }"
    >
      <SiteEventCard :event="event" :now-iso="props.nowIso" />
    </div>
  </div>
</template>
