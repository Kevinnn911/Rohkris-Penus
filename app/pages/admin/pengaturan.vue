<!-- File: app/pages/admin/pengaturan.vue -->
<script setup lang="ts">
import type { AdminSettingsResponse } from "#shared/types/admin";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminSettingsResponse>(
  "admin-settings",
  () => $fetch<AdminSettingsResponse>("/api/admin/settings", { headers }),
);
</script>

<template>
  <UiErrorState
    v-if="error && !data"
    title="Gagal memuat pengaturan"
    description="Pengaturan situs belum dapat diambil. Muat ulang halaman untuk mencoba lagi."
  />

  <div v-else-if="data" class="mx-auto max-w-3xl space-y-8">
    <AdminKepalaHalamanAdmin
      eyebrow="Situs"
      judul="Pengaturan Situs"
      deskripsi="Identitas, kontak, media sosial, dan profil Rohkris. Semua dapat diubah tanpa menyentuh source code."
    />

    <AdminFormPengaturan :settings="data.settings" @saved="refresh()" />
  </div>
</template>
