<!-- File: app/pages/admin/desain-tiket.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminEventsListResponse } from "#shared/types/admin";
import type { EventUntukDesainTiket } from "~/components/admin/tiket/GaleriDesainTiket.vue";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => route.fullPath,
});

useHead({
  title: "Desain Tiket \u2014 Panel Admin",
});

const headers = useRequestHeaders(["cookie"]);

const { data, refresh } = await useAsyncData<AdminEventsListResponse>(
  "admin-desain-tiket-events",
  () => $fetch<AdminEventsListResponse>("/api/admin/events", { headers }),
);

const eventItems = computed<EventUntukDesainTiket[]>(() =>
  (data.value?.events ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    slug: e.slug,
    category: e.category,
    status: e.status,
    registration_mode: e.registration_mode,
    ticket_design: e.ticket_design ?? "classic",
  })),
);
</script>

<template>
  <div class="space-y-8">
    <AdminKepalaHalamanAdmin
      eyebrow="Katalog E-Tiket"
      judul="Desain Tiket"
      deskripsi="Pustaka seluruh desain E-Tiket kustom yang tersimpan di dalam kode. Pilih, pratinjau, atau terapkan desain tiket ke kegiatan mana pun tanpa kehilangan desain sebelumnya."
    >
      <template #aksi>
        <UiButtonLink href="/admin/kegiatan" variant="secondary">
          <UiIcon name="calendar" class="size-4" />
          Kelola Kegiatan
        </UiButtonLink>
      </template>
    </AdminKepalaHalamanAdmin>

    <AdminTiketGaleriDesainTiket :events="eventItems" @applied="refresh()" />
  </div>
</template>
