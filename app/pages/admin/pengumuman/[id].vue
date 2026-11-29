<!-- File: app/pages/admin/pengumuman/[id].vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminAnnouncementDetailResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => route.fullPath,
});

const route = useRoute();
const id = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminAnnouncementDetailResponse>(
  () => `admin-announcement-${id.value}`,
  () =>
    $fetch<AdminAnnouncementDetailResponse>(
      `/api/admin/announcements/${encodeURIComponent(id.value)}`,
      { headers },
    ),
  {
    watch: [id],
  },
);

if (error.value || !data.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Pengumuman tidak ditemukan",
    fatal: true,
  });
}
</script>

<template>
  <div v-if="data" class="mx-auto max-w-3xl space-y-8">
    <AdminRemahRoti
      :induk="{ href: '/admin/pengumuman', label: 'Kelola Pengumuman' }"
      :sekarang="data.announcement.title"
    />

    <AdminKepalaHalamanAdmin eyebrow="Pengumuman" judul="Edit Pengumuman" />

    <AdminFormPengumuman
      :pengumuman="data.announcement"
      @saved="refresh()"
    />
  </div>
</template>
