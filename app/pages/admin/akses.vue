<!-- File: app/pages/admin/akses.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminUsersListResponse } from "#shared/types/admin";
import type { AdminRole } from "#shared/types/db";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  requireSuperAdmin: true,
});

const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminUsersListResponse>(
  "admin-users",
  () => $fetch<AdminUsersListResponse>("/api/admin/admins", { headers }),
);

const ROLE_LABEL: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  editor: "Editor",
};

const ikonBulat = "grid size-11 shrink-0 place-items-center rounded-full text-navy-950";

function inisial(nama: string): string {
  return (
    nama
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((kata) => kata.charAt(0))
      .join("")
      .toUpperCase() || "A"
  );
}

const daftarAdmin = computed(() => data.value?.admins ?? []);
const currentAdminId = computed(() => data.value?.currentAdminId ?? "");
const jumlahAktif = computed(() => daftarAdmin.value.filter((admin) => admin.is_active).length);
</script>

<template>
  <UiErrorState
    v-if="error && !data"
    title="Gagal memuat daftar admin"
    description="Data akun admin belum dapat diambil. Muat ulang halaman untuk mencoba lagi."
  />

  <div v-else-if="data" class="mx-auto max-w-5xl space-y-12">
    <header class="flex flex-wrap items-end justify-between gap-6">
      <div class="max-w-2xl">
        <p class="text-sm font-medium text-navy-600">Akses Panel</p>
        <h1 class="mt-2 text-4xl font-bold leading-[1.05] tracking-display text-navy-950 text-balance sm:text-5xl">
          Kelola Admin
        </h1>
        <p class="mt-3 text-base leading-relaxed text-navy-600 sm:text-lg">
          Admin dan Super Admin memiliki hak akses penuh yang setara untuk menambah, menonaktifkan,
          mereset sandi, maupun mengubah peran pengurus.
        </p>
      </div>
      <p class="inline-flex min-h-11 items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-sm text-navy-600 ring-1 ring-inset ring-navy-200">
        <span aria-hidden="true" class="grid size-8 place-items-center rounded-full bg-navy-100 text-navy-950">
          <UiIcon name="users" class="size-4" />
        </span>
        <span>
          <strong class="font-semibold text-navy-950">{{ jumlahAktif }}</strong> aktif dari
          {{ " " }}
          <strong class="font-semibold text-navy-950">{{ daftarAdmin.length }}</strong> akun
        </span>
      </p>
    </header>

    <section
      aria-labelledby="judul-daftar-admin"
      class="overflow-hidden rounded-card border border-navy-200/80 bg-white"
    >
      <div class="flex items-center gap-3 px-5 pb-4 pt-5 sm:px-6">
        <span aria-hidden="true" :class="`${ikonBulat} bg-navy-100`">
          <UiIcon name="shield" class="size-5" />
        </span>
        <div>
          <h2 id="judul-daftar-admin" class="text-lg font-bold tracking-heading text-navy-950">
            Daftar admin
          </h2>
          <p class="text-sm text-navy-500">Pengguna yang memiliki akses ke panel ini.</p>
        </div>
      </div>

      <div class="overflow-x-auto px-2.5 pb-2.5">
        <table class="w-full text-left text-sm">
          <caption class="sr-only">Daftar pengguna dengan akses panel admin</caption>
          <thead class="text-xs text-navy-600 [&_th]:bg-ivory-100 [&_th:first-child]:rounded-l-full [&_th:last-child]:rounded-r-full">
            <tr>
              <th scope="col" class="px-4 py-3 font-semibold">Nama</th>
              <th scope="col" class="px-4 py-3 font-semibold">Peran</th>
              <th scope="col" class="px-4 py-3 font-semibold">Status</th>
              <th scope="col" class="px-4 py-3 font-semibold">Ditambahkan</th>
              <th scope="col" class="px-4 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-navy-100">
            <tr
              v-for="admin in daftarAdmin"
              :key="admin.id"
              class="align-middle transition-colors hover:bg-navy-50/70"
            >
              <td class="min-w-[14rem] px-4 py-3.5">
                <div class="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    :class="
                      admin.role === 'super_admin' || admin.role === 'admin'
                        ? 'grid size-10 shrink-0 place-items-center rounded-full bg-navy-950 text-xs font-semibold text-white'
                        : 'grid size-10 shrink-0 place-items-center rounded-full bg-navy-100 text-xs font-bold text-navy-800'
                    "
                  >
                    {{ inisial(admin.display_name) }}
                  </span>
                  <div class="min-w-0">
                    <p class="font-semibold text-navy-950">
                      {{ admin.display_name }}
                      <span
                        v-if="admin.id === currentAdminId"
                        class="ml-2 rounded-full bg-sage-100 px-2 py-0.5 text-[0.72rem] font-medium text-sage-700"
                      >
                        (Anda)
                      </span>
                    </p>
                    <p class="mt-0.5 max-w-[16rem] truncate text-xs text-navy-600">
                      {{ admin.email }}
                    </p>
                  </div>
                </div>
              </td>
              <td class="whitespace-nowrap px-4 py-3.5">
                <UiBadge
                  :tone="admin.role === 'super_admin' || admin.role === 'admin' ? 'gold' : 'neutral'"
                  class="whitespace-nowrap"
                >
                  {{ ROLE_LABEL[admin.role] }}
                </UiBadge>
              </td>
              <td class="whitespace-nowrap px-4 py-3.5">
                <UiBadge :tone="admin.is_active ? 'success' : 'danger'" class="whitespace-nowrap">
                  {{ admin.is_active ? "Aktif" : "Nonaktif" }}
                </UiBadge>
              </td>
              <td class="whitespace-nowrap px-4 py-3.5 text-navy-700">
                {{ formatTanggalSingkat(admin.created_at) ?? "\u2014" }}
              </td>
              <td class="whitespace-nowrap px-4 py-3.5 text-right">
                <AdminAksiAdmin
                  :id="admin.id"
                  :aktif="admin.is_active"
                  :role="admin.role"
                  :nama="admin.display_name"
                  :diri-sendiri="admin.id === currentAdminId"
                  @updated="refresh()"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section aria-labelledby="judul-tambah-admin" class="space-y-5">
      <div class="flex items-center gap-3">
        <span aria-hidden="true" :class="`${ikonBulat} bg-navy-100`">
          <UiIcon name="plus" class="size-5" />
        </span>
        <div>
          <h2 id="judul-tambah-admin" class="text-2xl font-bold tracking-heading text-navy-950">
            Tambah Admin
          </h2>
          <p class="text-sm text-navy-600">Buat akun login untuk pengurus panel.</p>
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div class="h-fit rounded-card border border-navy-200/80 bg-white p-6 text-sm text-navy-700 sm:p-7">
          <div class="flex items-start justify-between gap-3">
            <span aria-hidden="true" :class="`${ikonBulat} bg-navy-100`">
              <UiIcon name="info" class="size-5" />
            </span>
            <span class="inline-flex rounded-full bg-gold-100 px-2.5 py-1 text-[0.72rem] font-medium text-gold-700">
              Panduan
            </span>
          </div>
          <p class="mt-4 text-base font-semibold text-navy-950">Langkah menambah admin baru</p>
          <ol class="mt-4 space-y-3">
            <li class="flex gap-3">
              <span
                aria-hidden="true"
                class="grid size-7 shrink-0 place-items-center rounded-full bg-navy-100 text-xs font-semibold text-navy-950 tabular-nums"
              >
                1
              </span>
              <span class="sr-only">Langkah 1: </span>
              <span class="pt-0.5 leading-relaxed">
                Isi <strong>email</strong> dan <strong>nama</strong> pengurus pada formulir.
              </span>
            </li>
            <li class="flex gap-3">
              <span
                aria-hidden="true"
                class="grid size-7 shrink-0 place-items-center rounded-full bg-navy-100 text-xs font-semibold text-navy-950 tabular-nums"
              >
                2
              </span>
              <span class="sr-only">Langkah 2: </span>
              <span class="pt-0.5 leading-relaxed">
                Buat <strong>kata sandi awal</strong> yang kuat (minimal 10 karakter).
              </span>
            </li>
            <li class="flex gap-3">
              <span
                aria-hidden="true"
                class="grid size-7 shrink-0 place-items-center rounded-full bg-navy-100 text-xs font-semibold text-navy-950 tabular-nums"
              >
                3
              </span>
              <span class="sr-only">Langkah 3: </span>
              <span class="pt-0.5 leading-relaxed">
                Sampaikan kata sandi itu langsung kepada pengurus &mdash; jangan lewat grup chat.
              </span>
            </li>
          </ol>
          <p class="mt-5 rounded-2xl bg-ivory-100 px-4 py-3 text-xs leading-relaxed text-navy-600">
            Akun yang dinonaktifkan langsung keluar dari semua perangkat dan tidak bisa masuk lagi
            sampai diaktifkan kembali.
          </p>
        </div>

        <AdminFormTambahAdmin @saved="refresh()" />
      </div>
    </section>
  </div>
</template>
