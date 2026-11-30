<!-- File: app/pages/admin/berita/baru.vue -->
<script setup lang="ts">
import type { AdminActionResult, AdminNewsListResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const headers = useRequestHeaders(["cookie"]);

const { data } = await useAsyncData<AdminNewsListResponse>(
  "admin-news-options",
  () => $fetch<AdminNewsListResponse>("/api/admin/news", { headers }),
);

async function handleSaved(res: AdminActionResult) {
  if (!res.ok) return;
  const target = res.id ? `/admin/berita/${encodeURIComponent(res.id)}` : "/admin/berita";
  await navigateTo(target, { replace: true });
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-8">
    <AdminRemahRoti
      :induk="{ href: '/admin/berita', label: 'Kelola Berita' }"
      sekarang="Tulis Berita"
    />

    <AdminKepalaHalamanAdmin
      eyebrow="Berita baru"
      judul="Tulis Berita Baru"
      deskripsi="Gunakan untuk recap kegiatan atau pengumuman panjang."
    />

    <AdminFormBerita :pilihan-event="data?.eventOptions ?? []" @saved="handleSaved" />
  </div>
</template>
