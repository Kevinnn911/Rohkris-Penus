<!-- File: app/pages/admin/kegiatan/[id]/formulir.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminEventFormResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  requireSuperAdmin: true,
  key: (route) => route.fullPath,
});

const emit = defineEmits<{
  eventUpdated: [];
}>();

const route = useRoute();
const eventId = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminEventFormResponse>(
  () => `admin-event-form-${eventId.value}`,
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
      ? `Formulir: ${data.value.event.title} \u2014 Panel Admin`
      : "Formulir Pendaftaran \u2014 Panel Admin",
  ),
});

const deskripsiHalaman = computed(() => {
  if (!data.value) return undefined;
  return data.value.modeInternal
    ? "Susun pertanyaan seperti di Google Form. Respons tersimpan di server dan bisa dilihat di tab Respons."
    : "Kegiatan ini masih memakai formulir luar. Anda tetap bisa menyusun formulir di sini, lalu pilih \u201CFormulir internal\u201D di tab Detail untuk mengaktifkannya.";
});

async function handleFormSaved(): Promise<void> {
  emit("eventUpdated");
  await refresh();
}
</script>

<template>
  <div v-if="data" class="space-y-8">
    <AdminKepalaHalamanAdmin
      eyebrow="Formulir internal"
      judul="Formulir Pendaftaran"
      :deskripsi="deskripsiHalaman"
    />

    <AdminFormulirPembangunFormulir
      :event-id="eventId"
      :event-slug="data.event.slug"
      :initial-definition="data.definition"
      :initial-settings="data.settings"
      :revision="data.revision"
      :response-count="data.responseCount"
      :locked-ids="data.lockedIds"
      :school-usage="data.schoolUsage ?? {}"
      :email-configured="data.emailConfigured"
      :mode-internal="data.modeInternal"
      @saved="handleFormSaved"
    />
  </div>
</template>
