<!-- File: app/pages/admin/pengaturan.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminMailSettingsView, AdminSettingsResponse } from "#shared/types/admin";
import type { AdminAuthState } from "#shared/utils/admin-route-guard";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  requireSuperAdmin: true,
});

const headers = useRequestHeaders(["cookie"]);
const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);
const canManageMail = computed(() => {
  const role = authState.value?.admin?.role;
  return role === "super_admin" || role === "admin";
});

const { data, error, refresh } = await useAsyncData<AdminSettingsResponse>(
  "admin-settings",
  () => $fetch<AdminSettingsResponse>("/api/admin/settings", { headers }),
);

const { data: mailData, refresh: refreshMail } = await useAsyncData<AdminMailSettingsView | null>(
  "admin-mail-settings",
  async () => {
    if (!canManageMail.value) return null;
    return $fetch<AdminMailSettingsView>("/api/admin/mail-settings", { headers });
  },
  {
    watch: [canManageMail],
  },
);
</script>

<template>
  <UiErrorState
    v-if="error && !data"
    title="Gagal memuat pengaturan"
    description="Pengaturan situs belum dapat diambil. Muat ulang halaman untuk mencoba lagi."
  />

  <div v-else-if="data" class="mx-auto max-w-3xl space-y-10">
    <AdminKepalaHalamanAdmin
      eyebrow="Situs"
      judul="Pengaturan Situs"
      deskripsi="Identitas, kontak, media sosial, profil Rohkris, dan konfigurasi pengiriman email. Semua dapat diubah tanpa menyentuh source code."
    />

    <AdminFormPengaturanEmail
      v-if="canManageMail && mailData"
      :mail-settings="mailData"
      :default-test-email="data.settings.contact_email || authState?.email || ''"
      @updated="refreshMail()"
    />

    <AdminFormPengaturan :settings="data.settings" @saved="refresh()" />
  </div>
</template>
