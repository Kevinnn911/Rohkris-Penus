<!-- File: app/pages/admin/pengumuman/index.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminAnnouncementsListResponse } from "#shared/types/admin";
import type { BadgeTone } from "#shared/types/ui";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminAnnouncementsListResponse>(
  "admin-announcements-list",
  () => $fetch<AdminAnnouncementsListResponse>("/api/admin/announcements", { headers }),
);

const STATUS_TONE: Record<string, BadgeTone> = {
  published: "success",
  draft: "warning",
  archived: "neutral",
};

const STATUS_LABEL: Record<string, string> = {
  published: "Terbit",
  draft: "Draft",
  archived: "Arsip",
};

const pengumuman = computed(() => data.value?.announcements ?? []);
</script>

<template>
  <UiErrorState
    v-if="error && !data"
    title="Gagal memuat pengumuman"
    description="Daftar pengumuman belum dapat diambil. Muat ulang halaman untuk mencoba lagi."
  />

  <div v-else-if="data" class="space-y-8">
    <AdminKepalaHalamanAdmin
      eyebrow="Konten"
      judul="Kelola Pengumuman"
      deskripsi="Pengumuman aktif tampil di beranda sesuai masa tayang dan prioritasnya."
    >
      <template #aksi>
        <UiButtonLink href="/admin/pengumuman/baru">
          <UiIcon name="plus" class="size-4" />
          Buat Pengumuman
        </UiButtonLink>
      </template>
    </AdminKepalaHalamanAdmin>

    <AdminKosongAdmin
      v-if="pengumuman.length === 0"
      ikon="megaphone"
      judul="Belum ada pengumuman"
      deskripsi="Buat pengumuman singkat untuk informasi penting yang perlu segera dilihat pengunjung."
    >
      <template #aksi>
        <UiButtonLink href="/admin/pengumuman/baru">
          <UiIcon name="plus" class="size-4" />
          Buat Pengumuman
        </UiButtonLink>
      </template>
    </AdminKosongAdmin>

    <AdminKartuTabel v-else>
      <table :class="kelasTabel.tabel">
        <caption class="sr-only">Daftar pengumuman</caption>
        <thead :class="kelasTabel.thead">
          <tr>
            <th scope="col" :class="kelasTabel.th">Judul</th>
            <th scope="col" :class="kelasTabel.th">Masa tayang</th>
            <th scope="col" :class="kelasTabel.th">Prioritas</th>
            <th scope="col" :class="kelasTabel.th">Status</th>
            <th scope="col" :class="`${kelasTabel.th} text-right`">Aksi</th>
          </tr>
        </thead>
        <tbody :class="kelasTabel.tbody">
          <tr v-for="item in pengumuman" :key="item.id" :class="kelasTabel.tr">
            <td :class="`${kelasTabel.td} min-w-[13rem] max-w-[20rem]`">
              <NuxtLink :to="`/admin/pengumuman/${item.id}`" :class="kelasTabel.tautanJudul">
                {{ item.title }}
              </NuxtLink>
            </td>
            <td :class="`${kelasTabel.td} whitespace-nowrap tabular-nums text-navy-700`">
              {{ formatTanggalSingkat(item.starts_at) ?? "Kapan saja" }}
              {{ " " }}
              <span class="text-navy-500">&ndash;</span>
              {{ " " }}
              {{ formatTanggalSingkat(item.ends_at) ?? "tanpa batas" }}
            </td>
            <td :class="`${kelasTabel.td} whitespace-nowrap`">
              <span class="inline-flex min-w-8 items-center justify-center rounded-full bg-navy-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-navy-800 ring-1 ring-inset ring-navy-600/10">
                {{ item.priority }}
              </span>
            </td>
            <td :class="`${kelasTabel.td} whitespace-nowrap`">
              <UiBadge :tone="STATUS_TONE[item.status] ?? 'neutral'">
                {{ STATUS_LABEL[item.status] ?? item.status }}
              </UiBadge>
            </td>
            <td :class="`${kelasTabel.td} text-right whitespace-nowrap`">
              <AdminAksiPengumuman
                :id="item.id"
                :judul="item.title"
                @updated="refresh()"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </AdminKartuTabel>
  </div>
</template>
