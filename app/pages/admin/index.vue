<!-- File: app/pages/admin/index.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminDashboardResponse } from "#shared/types/admin";
import type { BadgeTone, UiIconName } from "#shared/types/ui";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const route = useRoute();
const headers = useRequestHeaders(["cookie"]);
const isForbiddenNotice = computed(() => route.query.error === "forbidden");

const { data, error } = await useAsyncData<AdminDashboardResponse>(
  "admin-dashboard",
  () => $fetch<AdminDashboardResponse>("/api/admin/dashboard", { headers }),
);

const PINTASAN_DASAR: ReadonlyArray<{ href: string; label: string; icon: UiIconName }> = [
  { href: "/admin/kegiatan", label: "Kelola Kegiatan", icon: "calendar" },
  { href: "/admin/galeri/baru", label: "Tambah Dokumentasi", icon: "image" },
  { href: "/admin/berita/baru", label: "Tulis Berita", icon: "edit" },
  { href: "/admin/pengumuman/baru", label: "Buat Pengumuman", icon: "megaphone" },
];

const pintasan = computed(() => {
  const role = data.value?.admin.role;
  if (role === "super_admin" || role === "admin") {
    return [
      ...PINTASAN_DASAR,
      { href: "/admin/pengaturan", label: "Pengaturan Situs", icon: "settings" as UiIconName },
      { href: "/admin/akses", label: "Kelola Admin", icon: "shield" as UiIconName },
    ];
  }
  return PINTASAN_DASAR;
});

const STATUS_TONE: Record<string, BadgeTone> = {
  published: "success",
  draft: "warning",
  archived: "neutral",
  cancelled: "danger",
};

const STATUS_LABEL: Record<string, string> = {
  published: "Terbit",
  draft: "Draft",
  archived: "Arsip",
  cancelled: "Dibatalkan",
};

const statCards = computed(() => {
  const s = data.value?.summary;
  if (!s) return [];
  return [
    {
      label: "Total Kegiatan",
      nilai: s.totalEvent,
      keterangan: `${s.eventPublished} terbit \u00B7 ${s.eventDraft} draft`,
      icon: "calendar" as UiIconName,
      aksen: true,
    },
    {
      label: "Kegiatan Mendatang",
      nilai: s.eventMendatang,
      keterangan: "Sudah terbit dan belum lewat",
      icon: "clock" as UiIconName,
      aksen: false,
    },
    {
      label: "Berita",
      nilai: s.totalBerita,
      keterangan: `${s.beritaDraft} masih draft`,
      icon: "newspaper" as UiIconName,
      aksen: false,
    },
    {
      label: "Dokumentasi",
      nilai: s.totalMedia,
      keterangan: `${s.mediaDraft} masih draft`,
      icon: "image" as UiIconName,
      aksen: false,
    },
  ];
});
</script>

<template>
  <UiErrorState
    v-if="error && !data"
    title="Gagal memuat dashboard"
    description="Data dashboard belum dapat diambil. Muat ulang halaman untuk mencoba lagi."
  />

  <div v-else-if="data" class="space-y-12">
    <div
      v-if="isForbiddenNotice"
      role="alert"
      class="flex items-start gap-3 rounded-2xl border border-danger-600/20 bg-danger-50 px-4 py-3.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>Akun Anda tidak memiliki izin untuk membuka halaman yang diminta.</span>
    </div>

    <header class="flex flex-wrap items-end justify-between gap-6">
      <div class="max-w-2xl">
        <p class="text-sm font-medium text-navy-600">Dashboard</p>
        <h1 class="mt-2 text-4xl font-bold leading-[1.05] tracking-display text-navy-950 text-balance [overflow-wrap:anywhere] sm:text-5xl">
          Selamat datang, {{ data.admin.display_name }}
        </h1>
        <p class="mt-3 text-base leading-relaxed text-navy-600 sm:text-lg">
          Ringkasan konten Rohkris dan pintasan aksi utama.
        </p>
      </div>
      <UiButtonLink href="/admin/kegiatan/baru" size="lg">
        <UiIcon name="plus" class="size-4" />
        Buat Kegiatan
      </UiButtonLink>
    </header>

    <section aria-labelledby="judul-statistik">
      <h2 id="judul-statistik" class="sr-only">Statistik konten</h2>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          v-for="card in statCards"
          :key="card.label"
          class="flex h-full flex-col rounded-card border border-navy-200/80 bg-white p-5 sm:p-6"
        >
          <span
            aria-hidden="true"
            :class="
              cn(
                'grid size-11 shrink-0 place-items-center rounded-full text-navy-950',
                card.aksen ? 'bg-gold-300' : 'bg-navy-100',
              )
            "
          >
            <UiIcon :name="card.icon" class="size-5" />
          </span>
          <p class="mt-5 text-4xl font-bold leading-none tracking-display text-navy-950 tabular-nums">
            {{ card.nilai }}
          </p>
          <p class="mt-2 text-sm font-semibold text-navy-950">{{ card.label }}</p>
          <p v-if="card.keterangan" class="mt-0.5 text-xs text-navy-500">{{ card.keterangan }}</p>
        </div>
      </div>
    </section>

    <!-- Pintasan -->
    <section aria-labelledby="judul-pintasan">
      <h2 id="judul-pintasan" class="text-2xl font-bold tracking-heading text-navy-950">
        Pintasan
      </h2>
      <p class="mt-1.5 text-navy-600">Aksi yang paling sering dipakai pengurus.</p>
      <ul class="mt-5 flex flex-wrap gap-3">
        <li v-for="item in pintasan" :key="item.href">
          <UiButtonLink :href="item.href" variant="secondary">
            <UiIcon :name="item.icon" class="size-4" />
            {{ item.label }}
          </UiButtonLink>
        </li>
      </ul>
    </section>

    <div class="grid gap-6 lg:grid-cols-2">
      <!-- Kegiatan terbaru -->
      <section
        aria-labelledby="judul-event-terbaru"
        class="overflow-hidden rounded-card border border-navy-200/80 bg-white"
      >
        <div class="flex items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
          <div class="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-100 text-navy-950"
            >
              <UiIcon name="calendar" class="size-5" />
            </span>
            <h2 id="judul-event-terbaru" class="truncate text-lg font-bold tracking-heading text-navy-950">
              Kegiatan Terbaru
            </h2>
          </div>
          <div class="shrink-0">
            <SiteArrowLink href="/admin/kegiatan">Lihat semua</SiteArrowLink>
          </div>
        </div>

        <div
          v-if="data.recentEvents.length === 0"
          class="m-2.5 flex flex-col items-center rounded-inner bg-ivory-100 px-6 py-10 text-center"
        >
          <span
            aria-hidden="true"
            class="grid size-11 place-items-center rounded-full bg-white text-navy-700 ring-1 ring-inset ring-navy-200/80"
          >
            <UiIcon name="clock" class="size-5" />
          </span>
          <p class="mt-3 max-w-xs text-sm leading-relaxed text-navy-600">
            Belum ada kegiatan. Mulai dengan membuat kegiatan baru.
          </p>
        </div>

        <ul v-else class="space-y-1 p-2.5 pt-1">
          <li
            v-for="event in data.recentEvents"
            :key="event.id"
            class="flex items-center justify-between gap-3 rounded-inner px-3 py-3 transition-colors duration-150 hover:bg-navy-50 sm:px-4"
          >
            <div class="min-w-0">
              <NuxtLink
                :to="`/admin/kegiatan/${event.id}`"
                class="block truncate text-sm font-semibold text-navy-950 underline-offset-4 hover:underline"
              >
                {{ event.title }}
              </NuxtLink>
              <p class="mt-0.5 flex items-center gap-1.5 text-xs text-navy-500">
                <UiIcon name="calendar" class="size-3.5" />
                {{ formatTanggalSingkat(event.start_at) ?? "Tanggal belum diatur" }}
              </p>
            </div>
            <UiBadge :tone="STATUS_TONE[event.status] ?? 'neutral'" class="shrink-0">
              {{ STATUS_LABEL[event.status] ?? event.status }}
            </UiBadge>
          </li>
        </ul>
      </section>

      <!-- Berita terbaru -->
      <section
        aria-labelledby="judul-berita-terbaru"
        class="overflow-hidden rounded-card border border-navy-200/80 bg-white"
      >
        <div class="flex items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
          <div class="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-100 text-navy-950"
            >
              <UiIcon name="newspaper" class="size-5" />
            </span>
            <h2 id="judul-berita-terbaru" class="truncate text-lg font-bold tracking-heading text-navy-950">
              Berita Terbaru
            </h2>
          </div>
          <div class="shrink-0">
            <SiteArrowLink href="/admin/berita">Lihat semua</SiteArrowLink>
          </div>
        </div>

        <div
          v-if="data.recentNews.length === 0"
          class="m-2.5 flex flex-col items-center rounded-inner bg-ivory-100 px-6 py-10 text-center"
        >
          <span
            aria-hidden="true"
            class="grid size-11 place-items-center rounded-full bg-white text-navy-700 ring-1 ring-inset ring-navy-200/80"
          >
            <UiIcon name="clock" class="size-5" />
          </span>
          <p class="mt-3 max-w-xs text-sm leading-relaxed text-navy-600">
            Belum ada berita.
          </p>
        </div>

        <ul v-else class="space-y-1 p-2.5 pt-1">
          <li
            v-for="post in data.recentNews"
            :key="post.id"
            class="flex items-center justify-between gap-3 rounded-inner px-3 py-3 transition-colors duration-150 hover:bg-navy-50 sm:px-4"
          >
            <div class="min-w-0">
              <NuxtLink
                :to="`/admin/berita/${post.id}`"
                class="block truncate text-sm font-semibold text-navy-950 underline-offset-4 hover:underline"
              >
                {{ post.title }}
              </NuxtLink>
              <p class="mt-0.5 flex items-center gap-1.5 text-xs text-navy-500">
                <UiIcon name="clock" class="size-3.5" />
                {{ formatTanggalSingkat(post.published_at) ?? "Belum terbit" }}
              </p>
            </div>
            <UiBadge :tone="STATUS_TONE[post.status] ?? 'neutral'" class="shrink-0">
              {{ STATUS_LABEL[post.status] ?? post.status }}
            </UiBadge>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
