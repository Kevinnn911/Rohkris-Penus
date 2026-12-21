<!-- File: app/pages/admin/kegiatan/[id]/tiket.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminEventTicketsResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => route.fullPath,
});

const route = useRoute();
const eventId = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminEventTicketsResponse>(
  () => `admin-event-tickets-${eventId.value}`,
  () =>
    $fetch<AdminEventTicketsResponse>(
      `/api/admin/events/${encodeURIComponent(eventId.value)}/tickets`,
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

useHead({
  title: computed(() =>
    data.value
      ? `Tiket: ${data.value.event.title} \u2014 Panel Admin`
      : "Tiket Peserta \u2014 Panel Admin",
  ),
});
</script>

<template>
  <div v-if="data" class="space-y-8">
    <template v-if="!data.hasForm">
      <AdminKepalaHalamanAdmin eyebrow="E-Tiket &amp; Presensi" judul="Tiket Peserta" />
      <AdminKosongAdmin
        ikon="users"
        judul="Formulir belum dibuat"
        deskripsi="Buat dan aktifkan formulir pendaftaran internal terlebih dahulu agar sistem tiket dan QR dapat diterbitkan."
      />
    </template>

    <template v-else>
      <AdminKepalaHalamanAdmin
        eyebrow="E-Tiket &amp; Presensi"
        judul="Daftar Tiket &amp; Server Backup"
        :deskripsi="`Kelola presensi peserta, kontak perwakilan rombongan, penukaran kupon, dan tiket cadangan untuk kegiatan \u201C${data.event.title}\u201D.`"
      />

      <AdminTiketManajemenTiket
        :event-id="eventId"
        :event-title="data.event.title"
        :event-summary="data.event.summary"
        :event-date="data.eventDate"
        :start-at="data.event.start_at"
        :end-at="data.event.end_at"
        :event-location="data.event.location"
        :banner-url="data.event.cover_image_url"
        :ticket-design="data.event.ticket_design"
        :admin-role="data.adminRole ?? null"
        :tickets="data.tickets"
        @refresh="refresh()"
      />
    </template>
  </div>
</template>
