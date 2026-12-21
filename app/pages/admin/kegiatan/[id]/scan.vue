<!-- File: app/pages/admin/kegiatan/[id]/scan.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminEventFormResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => route.fullPath,
});

const route = useRoute();
const eventId = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);

const { data, error } = await useAsyncData<AdminEventFormResponse>(
  () => `admin-event-scan-${eventId.value}`,
  () =>
    $fetch<AdminEventFormResponse>(
      `/api/admin/events/${encodeURIComponent(eventId.value)}/form`,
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
      ? `Pindai QR: ${data.value.event.title} \u2014 Panel Admin`
      : "Pemindai Kode QR Tiket \u2014 Panel Admin",
  ),
});
</script>

<template>
  <div v-if="data" class="space-y-8">
    <template v-if="!data.modeInternal || !data.definition">
      <AdminKepalaHalamanAdmin
        eyebrow="Presensi &amp; Penukaran Kupon"
        judul="Pemindai Kode QR Tiket"
      />
      <AdminKosongAdmin
        ikon="ticket"
        judul="Formulir internal belum aktif"
        deskripsi="Aktifkan mode pendaftaran internal dan simpan formulir terlebih dahulu sebelum menggunakan pemindai kode QR E-Tiket."
      >
        <template #aksi>
          <UiButtonLink :href="`/admin/kegiatan/${eventId}/formulir`" variant="secondary">
            Buka Tab Formulir
          </UiButtonLink>
        </template>
      </AdminKosongAdmin>
    </template>

    <template v-else>
      <AdminKepalaHalamanAdmin
        eyebrow="Presensi &amp; Penukaran Kupon"
        judul="Pemindai Kode QR Tiket"
        :deskripsi="`Pindai kode QR e-tiket peserta untuk memverifikasi kehadiran dan penukaran kupon fisik pada kegiatan \u201C${data.event.title}\u201D.`"
      />

      <AdminTiketPindaiTiket
        :event-id="eventId"
        :event-title="data.event.title"
        :redemption-mode="data.settings.ticketRedemptionMode ?? 'flexible'"
      />
    </template>
  </div>
</template>
