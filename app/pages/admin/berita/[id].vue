<!-- File: app/pages/admin/berita/[id].vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminNewsDetailResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => route.fullPath,
});

const route = useRoute();
const id = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminNewsDetailResponse>(
  () => `admin-news-${id.value}`,
  () => $fetch<AdminNewsDetailResponse>(`/api/admin/news/${encodeURIComponent(id.value)}`, { headers }),
  {
    watch: [id],
  },
);

if (error.value || !data.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Berita tidak ditemukan",
    fatal: true,
  });
}
</script>

<template>
  <div v-if="data" class="mx-auto max-w-3xl space-y-8">
    <AdminRemahRoti
      :induk="{ href: '/admin/berita', label: 'Kelola Berita' }"
      :sekarang="data.post.title"
    />

    <AdminKepalaHalamanAdmin eyebrow="Berita" judul="Edit Berita" />

    <AdminFormBerita
      :post="data.post"
      :pilihan-event="data.eventOptions"
      @saved="refresh()"
    />
  </div>
</template>
