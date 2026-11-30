<!-- File: app/pages/admin/galeri/baru.vue -->
<script setup lang="ts">
import type { AdminActionResult, AdminMediaListResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const headers = useRequestHeaders(["cookie"]);

const { data } = await useAsyncData<AdminMediaListResponse>(
  "admin-media-options",
  () => $fetch<AdminMediaListResponse>("/api/admin/media", { headers }),
);

async function handleSaved(res: AdminActionResult) {
  if (!res.ok) return;
  const target = res.id ? `/admin/galeri/${encodeURIComponent(res.id)}` : "/admin/galeri";
  await navigateTo(target, { replace: true });
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-8">
    <AdminRemahRoti
      :induk="{ href: '/admin/galeri', label: 'Kelola Dokumentasi' }"
      sekarang="Tambah"
    />

    <AdminKepalaHalamanAdmin
      eyebrow="Dokumentasi baru"
      judul="Tambah Dokumentasi"
      deskripsi="Pastikan penggunaan foto siswa sudah sesuai kebijakan sekolah dan persetujuan yang berlaku."
    />

    <AdminFormMedia :pilihan-event="data?.eventOptions ?? []" @saved="handleSaved" />
  </div>
</template>
