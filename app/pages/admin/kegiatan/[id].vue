<!-- File: app/pages/admin/kegiatan/[id].vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminEventDetailResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => String(route.params.id),
});

const route = useRoute();
const eventId = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminEventDetailResponse>(
  () => `admin-event-shell-${eventId.value}`,
  () =>
    $fetch<AdminEventDetailResponse>(
      `/api/admin/events/${encodeURIComponent(eventId.value)}`,
      { headers },
    ),
  {
    watch: [eventId],
  },
);

if (error.value || !data.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Kegiatan tidak ditemukan",
    fatal: true,
  });
}
</script>

<template>
  <div v-if="data" class="space-y-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <AdminRemahRoti
        :induk="{ href: '/admin/kegiatan', label: 'Kelola Kegiatan' }"
        :sekarang="data.event.title"
      />
      <AdminSubNavKegiatan
        :event-id="eventId"
        :jumlah-respons="data.responseCount"
        :registration-mode="data.event.registration_mode"
      />
    </div>

    <NuxtPage
      :event="data.event"
      :form-summary="data.formSummary"
      @event-updated="refresh()"
    />
  </div>
</template>
