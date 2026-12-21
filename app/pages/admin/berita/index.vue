<!-- File: app/pages/admin/berita/index.vue -->
<script setup lang="ts">
import { computed, ref } from "vue";

import type { AdminNewsListResponse } from "#shared/types/admin";
import type { ContentStatus } from "#shared/types/db";
import type { BadgeTone } from "#shared/types/ui";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const headers = useRequestHeaders(["cookie"]);

const { data, error, refresh } = await useAsyncData<AdminNewsListResponse>(
  "admin-news-list",
  () => $fetch<AdminNewsListResponse>("/api/admin/news", { headers }),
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

const search = ref("");
const filterStatus = ref<"all" | ContentStatus>("all");

const berita = computed(() => data.value?.news ?? []);
const filteredBerita = computed(() => {
  const q = search.value.trim().toLowerCase();
  return berita.value.filter((post) => {
    if (filterStatus.value !== "all" && post.status !== filterStatus.value) return false;
    if (!q) return true;
    const haystack = [post.title, post.slug, post.excerpt]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
});

function resetFilter() {
  search.value = "";
  filterStatus.value = "all";
}
</script>

<template>
  <UiErrorState
    v-if="error && !data"
    title="Gagal memuat berita"
    description="Daftar berita belum dapat diambil. Muat ulang halaman untuk mencoba lagi."
  />

  <div v-else-if="data" class="space-y-8">
    <AdminKepalaHalamanAdmin eyebrow="Konten" judul="Kelola Berita">
      <template #deskripsi>
        <strong class="font-semibold text-navy-900">{{ berita.length }} berita</strong>
        {{ " " }}tersimpan.
      </template>
      <template #aksi>
        <UiButtonLink href="/admin/berita/baru">
          <UiIcon name="plus" class="size-4" />
          Tulis Berita
        </UiButtonLink>
      </template>
    </AdminKepalaHalamanAdmin>

    <AdminKosongAdmin
      v-if="berita.length === 0"
      ikon="newspaper"
      judul="Belum ada berita"
      deskripsi="Tulis recap setelah kegiatan terlaksana agar jejaknya terdokumentasi."
    >
      <template #aksi>
        <UiButtonLink href="/admin/berita/baru">
          <UiIcon name="plus" class="size-4" />
          Tulis Berita
        </UiButtonLink>
      </template>
    </AdminKosongAdmin>

    <div v-else class="space-y-4">
      <div class="flex flex-col gap-3 rounded-2xl border border-navy-200/80 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative max-w-sm flex-1">
          <input
            v-model="search"
            type="search"
            placeholder="Cari judul atau slug berita..."
            class="min-h-10 w-full rounded-full border border-navy-200 bg-navy-50/50 pr-4 pl-10 text-sm text-navy-950 placeholder:text-navy-400 focus:border-navy-950 focus:bg-white focus:ring-2 focus:ring-gold-200 focus:outline-none"
          >
          <UiIcon
            name="search"
            class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-navy-400"
          />
        </div>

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

      <div
        v-if="filteredBerita.length === 0"
        class="rounded-card border border-dashed border-navy-300 bg-white px-6 py-12 text-center"
      >
        <p class="text-base font-semibold text-navy-950">Tidak ada berita yang cocok</p>
        <p class="mt-1 text-sm text-navy-600">
          Coba ubah kata kunci pencarian atau pilih filter status lainnya.
        </p>
        <div class="mt-4">
          <UiButton variant="secondary" size="sm" @click="resetFilter">
            Reset filter
          </UiButton>
        </div>
      </div>

      <AdminKartuTabel v-else>
        <table :class="kelasTabel.tabel">
          <caption class="sr-only">Daftar berita dan recap kegiatan</caption>
          <thead :class="kelasTabel.thead">
            <tr>
              <th scope="col" :class="kelasTabel.th">Judul</th>
              <th scope="col" :class="kelasTabel.th">Terbit</th>
              <th scope="col" :class="kelasTabel.th">Status</th>
              <th scope="col" :class="`${kelasTabel.th} text-right`">Aksi</th>
            </tr>
          </thead>
          <tbody :class="kelasTabel.tbody">
            <tr v-for="post in filteredBerita" :key="post.id" :class="kelasTabel.tr">
              <td :class="`${kelasTabel.td} min-w-[14rem] max-w-[22rem]`">
                <NuxtLink :to="`/admin/berita/${post.id}`" :class="kelasTabel.tautanJudul">
                  {{ post.title }}
                </NuxtLink>
                <p class="mt-0.5 truncate text-xs text-navy-500">/{{ post.slug }}</p>
              </td>
              <td :class="`${kelasTabel.td} whitespace-nowrap tabular-nums text-navy-700`">
                {{ formatTanggalSingkat(post.published_at) ?? "\u2014" }}
              </td>
              <td :class="`${kelasTabel.td} whitespace-nowrap`">
                <UiBadge :tone="STATUS_TONE[post.status] ?? 'neutral'">
                  {{ STATUS_LABEL[post.status] ?? post.status }}
                </UiBadge>
              </td>
              <td :class="`${kelasTabel.td} text-right whitespace-nowrap`">
                <AdminAksiBerita
                  :id="post.id"
                  :status="post.status"
                  :judul="post.title"
                  @updated="refresh()"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </AdminKartuTabel>
    </div>
  </div>
</template>
