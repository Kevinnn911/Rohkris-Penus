<!-- File: app/pages/admin/galeri/index.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminMediaListResponse } from "#shared/types/admin";
import type { BadgeTone } from "#shared/types/ui";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminMediaListResponse>(
  "admin-media-list",
  () => $fetch<AdminMediaListResponse>("/api/admin/media", { headers }),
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

const media = computed(() => data.value?.media ?? []);
</script>

<template>
  <UiErrorState
    v-if="error && !data"
    title="Gagal memuat dokumentasi"
    description="Daftar dokumentasi belum dapat diambil. Muat ulang halaman untuk mencoba lagi."
  />

  <div v-else-if="data" class="space-y-8">
    <AdminKepalaHalamanAdmin eyebrow="Konten" judul="Kelola Dokumentasi">
      <template #deskripsi>
        <strong class="font-semibold text-navy-900">{{ media.length }} item</strong>
        {{ " " }}dokumentasi tersimpan.
      </template>
      <template #aksi>
        <UiButtonLink href="/admin/galeri/baru">
          <UiIcon name="plus" class="size-4" />
          Tambah Dokumentasi
        </UiButtonLink>
      </template>
    </AdminKepalaHalamanAdmin>

    <AdminKosongAdmin
      v-if="media.length === 0"
      ikon="image"
      judul="Belum ada dokumentasi"
      deskripsi="Unggah foto kegiatan agar jemaat dan siswa dapat melihat kembali momen yang sudah berlalu. Pastikan Anda memiliki izin untuk memuat foto siswa."
    >
      <template #aksi>
        <UiButtonLink href="/admin/galeri/baru">
          <UiIcon name="plus" class="size-4" />
          Tambah Dokumentasi
        </UiButtonLink>
      </template>
    </AdminKosongAdmin>

    <ul v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <li
        v-for="item in media"
        :key="item.id"
        class="flex flex-col rounded-card border border-navy-200/80 bg-white p-2.5"
      >
        <div class="relative aspect-video overflow-hidden rounded-inner bg-navy-100">
          <img
            :src="item.media_url"
            :alt="item.alt_text"
            loading="lazy"
            class="h-full w-full object-cover"
          >
        </div>
        <div class="flex flex-1 flex-col px-3 pb-2 pt-4">
          <h2 class="truncate text-base font-semibold tracking-heading text-navy-950">
            <NuxtLink
              :to="`/admin/galeri/${item.id}`"
              class="underline-offset-4 decoration-gold-500 decoration-[3px] hover:underline"
            >
              {{ item.title ?? item.alt_text }}
            </NuxtLink>
          </h2>
          <div class="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-sm text-navy-500">
            <p>
              Urutan tampil
              {{ " " }}
              <span class="font-semibold tabular-nums text-navy-700">{{ item.sort_order }}</span>
            </p>
            <UiBadge :tone="STATUS_TONE[item.status] ?? 'neutral'">
              {{ STATUS_LABEL[item.status] ?? item.status }}
            </UiBadge>
          </div>
          <div class="mt-auto pt-4">
            <div class="border-t border-navy-100 pt-3.5">
              <AdminAksiMedia
                :id="item.id"
                :status="item.status"
                :judul="item.title ?? item.alt_text"
                @updated="refresh()"
              />
            </div>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>
