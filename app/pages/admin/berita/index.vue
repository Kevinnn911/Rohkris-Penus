<!-- File: app/pages/admin/berita/index.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminNewsListResponse } from "#shared/types/admin";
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

const berita = computed(() => data.value?.news ?? []);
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
          <tr v-for="post in berita" :key="post.id" :class="kelasTabel.tr">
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
</template>
