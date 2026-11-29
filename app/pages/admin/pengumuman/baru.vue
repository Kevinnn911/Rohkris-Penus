<!-- File: app/pages/admin/pengumuman/baru.vue -->
<script setup lang="ts">
definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});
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

    <AdminFormPengumuman />
  </div>
</template>
