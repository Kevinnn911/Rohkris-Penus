<!-- File: app/pages/admin/akun.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminAuthState } from "#shared/utils/admin-route-guard";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

useHead({
  title: "Akun & Sandi \u2014 Panel Admin",
});

const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);
const admin = computed(() => authState.value?.admin ?? null);
const email = computed(() => authState.value?.email ?? null);

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  editor: "Editor",
};

const labelPeran = computed(() => {
  const role = admin.value?.role;
  if (!role) return "";
  return ROLE_LABEL[role] ?? role.replace("_", " ");
});
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-10">
    <AdminKepalaHalamanAdmin
      eyebrow="Keamanan Akun"
      judul="Akun &amp; Sandi"
      deskripsi="Kelola kata sandi akun pengurus Anda untuk menjaga keamanan akses panel admin."
    />

    <div class="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <section
        v-if="admin"
        aria-labelledby="judul-info-akun"
        class="h-fit rounded-card border border-navy-200/80 bg-white p-6 sm:p-7"
      >
        <div class="flex items-center gap-3">
          <span
            aria-hidden="true"
            class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-100 text-navy-950"
          >
            <UiIcon name="shield" class="size-5" />
          </span>
          <div>
            <h2 id="judul-info-akun" class="text-base font-bold tracking-heading text-navy-950">
              Informasi akun
            </h2>
            <p class="text-xs text-navy-500">Akun yang sedang aktif masuk.</p>
          </div>
        </div>

        <dl class="mt-6 space-y-4 text-sm">
          <div class="border-t border-navy-100 pt-4 first:border-t-0 first:pt-0">
            <dt class="text-xs font-medium text-navy-500">Nama tampilan</dt>
            <dd class="mt-1 font-semibold text-navy-950 [overflow-wrap:anywhere]">
              {{ admin.display_name }}
            </dd>
          </div>
          <div v-if="email" class="border-t border-navy-100 pt-4">
            <dt class="text-xs font-medium text-navy-500">Email</dt>
            <dd class="mt-1 font-medium text-navy-800 [overflow-wrap:anywhere]">{{ email }}</dd>
          </div>
          <div class="border-t border-navy-100 pt-4">
            <dt class="text-xs font-medium text-navy-500">Peran</dt>
            <dd class="mt-1 font-semibold text-navy-950">{{ labelPeran }}</dd>
          </div>
          <div v-if="admin.last_login_at" class="border-t border-navy-100 pt-4">
            <dt class="text-xs font-medium text-navy-500">Masuk terakhir</dt>
            <dd class="mt-1 text-navy-700">
              {{ formatTanggalSingkat(admin.last_login_at) ?? "\u2014" }}
            </dd>
          </div>
        </dl>

        <p class="mt-6 rounded-2xl bg-ivory-100 px-4 py-3 text-xs leading-relaxed text-navy-600">
          Jika lupa kata sandi, hubungi Admin atau Super Admin lain, atau jalankan perintah
          <code class="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-navy-900">
            npm run admin:buat
          </code>
          di server.
        </p>
      </section>

      <AdminFormGantiSandi />
    </div>
  </div>
</template>
