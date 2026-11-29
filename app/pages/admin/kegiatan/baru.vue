<!-- File: app/pages/admin/kegiatan/baru.vue -->
<script setup lang="ts">
definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});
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

    <AdminFormEvent />
  </div>
</template>
