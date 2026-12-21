<!-- File: app/pages/admin/galeri/index.vue -->
<script setup lang="ts">
import { computed, ref } from "vue";

import type { AdminMediaListResponse } from "#shared/types/admin";
import type { ContentStatus, MediaType } from "#shared/types/db";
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

const FILTER_STATUS: ReadonlyArray<{ id: "all" | ContentStatus; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "published", label: "Terbit" },
  { id: "draft", label: "Draft" },
  { id: "archived", label: "Arsip" },
];

const FILTER_TYPE: ReadonlyArray<{ id: "all" | MediaType; label: string }> = [
  { id: "all", label: "Semua tipe" },
  { id: "image", label: "Foto" },
  { id: "video", label: "Video" },
  { id: "document", label: "Dokumen" },
];

const search = ref("");
const filterStatus = ref<"all" | ContentStatus>("all");
const filterType = ref<"all" | MediaType>("all");

const media = computed(() => data.value?.media ?? []);
const filteredMedia = computed(() => {
  const q = search.value.trim().toLowerCase();
  return media.value.filter((item) => {
    if (filterStatus.value !== "all" && item.status !== filterStatus.value) return false;
    if (filterType.value !== "all" && item.media_type !== filterType.value) return false;
    if (!q) return true;
    const haystack = [item.title, item.alt_text, item.caption]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
});

function resetFilter() {
  search.value = "";
  filterStatus.value = "all";
  filterType.value = "all";
}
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

    <div v-else class="space-y-5">
      <div class="flex flex-col gap-3 rounded-2xl border border-navy-200/80 bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div class="relative max-w-sm flex-1">
          <input
            v-model="search"
            type="search"
            placeholder="Cari judul atau keterangan dokumentasi..."
            class="min-h-10 w-full rounded-full border border-navy-200 bg-navy-50/50 pr-4 pl-10 text-sm text-navy-950 placeholder:text-navy-400 focus:border-navy-950 focus:bg-white focus:ring-2 focus:ring-gold-200 focus:outline-none"
          >
          <UiIcon
            name="search"
            class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-navy-400"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <label class="sr-only" for="filter-tipe-media">Filter tipe dokumentasi</label>
          <select
            id="filter-tipe-media"
            v-model="filterType"
            class="min-h-9 cursor-pointer rounded-full border border-navy-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-800 focus:border-navy-950 focus:outline-none"
          >
            <option v-for="opt in FILTER_TYPE" :key="opt.id" :value="opt.id">
              {{ opt.label }}
            </option>
          </select>

          <div class="flex flex-wrap items-center gap-1 rounded-full bg-navy-100/70 p-1">
            <button
              v-for="item in FILTER_STATUS"
              :key="item.id"
              type="button"
              :class="
                cn(
                  'pressable cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  filterStatus === item.id
                    ? 'bg-navy-950 text-white shadow-sm'
                    : 'text-navy-700 hover:bg-navy-200/60 hover:text-navy-950',
                )
              "
              @click="filterStatus = item.id"
            >
              {{ item.label }}
            </button>
          </div>
        </div>
      </div>

      <div
        v-if="filteredMedia.length === 0"
        class="rounded-card border border-dashed border-navy-300 bg-white px-6 py-12 text-center"
      >
        <p class="text-base font-semibold text-navy-950">Tidak ada dokumentasi yang cocok</p>
        <p class="mt-1 text-sm text-navy-600">
          Coba ubah kata kunci pencarian, tipe media, atau filter status lainnya.
        </p>
        <div class="mt-4">
          <UiButton variant="secondary" size="sm" @click="resetFilter">
            Reset filter
          </UiButton>
        </div>
      </div>

      <ul v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <li
          v-for="item in filteredMedia"
          :key="item.id"
          class="flex flex-col rounded-card border border-navy-200/80 bg-white p-2.5"
        >
          <div class="relative aspect-video overflow-hidden rounded-inner bg-navy-100">
            <img
              v-if="item.media_type === 'image'"
              :src="item.media_url"
              :alt="item.alt_text"
              loading="lazy"
              decoding="async"
              class="h-full w-full object-cover"
            >
            <a
              v-else
              :href="item.media_url"
              target="_blank"
              rel="noopener noreferrer"
              class="flex size-full flex-col items-center justify-center gap-2.5 bg-mist px-4 text-center transition-colors hover:bg-navy-100/70"
            >
              <span class="grid size-12 place-items-center rounded-2xl bg-white text-navy-950 shadow-soft ring-1 ring-inset ring-navy-200/80">
                <UiIcon
                  :name="item.media_type === 'video' ? 'youtube' : 'file'"
                  class="size-6"
                />
              </span>
              <span class="inline-flex items-center gap-1 text-xs font-semibold text-navy-800">
                {{ item.media_type === "video" ? "Tautan Video" : "Tautan Dokumen" }}
                <UiIcon name="arrow-up-right" class="size-3.5 text-navy-500" />
              </span>
            </a>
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
  </div>
</template>
