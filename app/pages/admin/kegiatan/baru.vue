<!-- File: app/pages/admin/kegiatan/baru.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

async function handleSaved(res: AdminActionResult) {
  if (!res.ok) return;
  const target = res.id ? `/admin/kegiatan/${encodeURIComponent(res.id)}` : "/admin/kegiatan";
  await navigateTo(target, { replace: true });
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-8">
    <AdminRemahRoti
      :induk="{ href: '/admin/kegiatan', label: 'Kelola Kegiatan' }"
      sekarang="Buat Kegiatan"
    />

    <AdminKepalaHalamanAdmin
      eyebrow="Kegiatan baru"
      judul="Buat Kegiatan Baru"
      deskripsi="Simpan sebagai draft bila belum siap diumumkan. Kegiatan draft tidak terlihat oleh pengunjung."
    />

    <AdminFormEvent @saved="handleSaved" />
  </div>
</template>
