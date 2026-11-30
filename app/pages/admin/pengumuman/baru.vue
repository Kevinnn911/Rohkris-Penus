<!-- File: app/pages/admin/pengumuman/baru.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

async function handleSaved(res: AdminActionResult) {
  if (!res.ok) return;
  const target = res.id ? `/admin/pengumuman/${encodeURIComponent(res.id)}` : "/admin/pengumuman";
  await navigateTo(target, { replace: true });
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-8">
    <AdminRemahRoti
      :induk="{ href: '/admin/pengumuman', label: 'Kelola Pengumuman' }"
      sekarang="Buat"
    />

    <AdminKepalaHalamanAdmin
      eyebrow="Pengumuman baru"
      judul="Buat Pengumuman"
    />

    <AdminFormPengumuman @saved="handleSaved" />
  </div>
</template>
