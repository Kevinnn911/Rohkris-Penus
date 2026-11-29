<!-- File: app/pages/admin/galeri/[id].vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminMediaDetailResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => route.fullPath,
});

const route = useRoute();
const id = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminMediaDetailResponse>(
  () => `admin-media-${id.value}`,
  () => $fetch<AdminMediaDetailResponse>(`/api/admin/media/${encodeURIComponent(id.value)}`, { headers }),
  {
    watch: [id],
  },
);

if (error.value || !data.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Dokumentasi tidak ditemukan",
    fatal: true,
  });
}
</script>

<template>
  <div v-if="data" class="mx-auto max-w-3xl space-y-8">
    <AdminRemahRoti
      :induk="{ href: '/admin/galeri', label: 'Kelola Dokumentasi' }"
      :sekarang="data.media.title ?? data.media.alt_text"
    />

    <AdminKepalaHalamanAdmin eyebrow="Dokumentasi" judul="Edit Dokumentasi" />

    <AdminFormMedia
      :media="data.media"
      :pilihan-event="data.eventOptions"
      @saved="refresh()"
    />
  </div>
</template>
