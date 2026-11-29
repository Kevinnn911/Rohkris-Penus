<!-- File: app/pages/kegiatan/index.vue -->
<script setup lang="ts">
import { computed } from "vue";

import { EVENT_CATEGORIES, type EventWithForm } from "#shared/types/db";

type PublicEventsResponse = {
  configured: boolean;
  failed: boolean;
  events: EventWithForm[];
  totalPublished: number;
  kategori: string;
  status: string;
};

const STATUS_FILTERS = [
  { value: "semua", label: "Semua" },
  { value: "mendatang", label: "Mendatang" },
  { value: "pendaftaran", label: "Pendaftaran Dibuka" },
  { value: "arsip", label: "Arsip" },
] as const;

const PAGE_DESCRIPTION =
  "Daftar seluruh kegiatan Rohani Kristen SMK PLUS PELITA NUSANTARA: Natal, Paskah, ibadah rutin, persekutuan, retreat, pelayanan, dan aksi sosial.";

const route = useRoute();
const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

useHead({
  title: "Kegiatan",
  meta: [
    { key: "description", name: "description", content: PAGE_DESCRIPTION },
    { key: "og:title", property: "og:title", content: "Kegiatan \u2014 Rohkris SMK Penus" },
    { key: "og:description", property: "og:description", content: PAGE_DESCRIPTION },
    { key: "og:url", property: "og:url", content: `${siteUrl}/kegiatan` },
    { key: "twitter:title", name: "twitter:title", content: "Kegiatan \u2014 Rohkris SMK Penus" },
    { key: "twitter:description", name: "twitter:description", content: PAGE_DESCRIPTION },
  ],
  link: [{ key: "canonical", rel: "canonical", href: `${siteUrl}/kegiatan` }],
});

const kategoriAktif = computed(() =>
  typeof route.query.kategori === "string" && route.query.kategori.trim()
    ? route.query.kategori.trim()
    : "semua",
);

const statusAktif = computed(() =>
  typeof route.query.status === "string" && route.query.status.trim()
    ? route.query.status.trim()
    : "semua",
);

const { data } = await useAsyncData<PublicEventsResponse>(
  () => `public-events-${kategoriAktif.value}-${statusAktif.value}`,
  () =>
    $fetch<PublicEventsResponse>("/api/public/events", {
      query: {
        kategori: kategoriAktif.value,
        status: statusAktif.value,
      },
    }),
  {
    watch: [kategoriAktif, statusAktif],
    default: () => ({
      configured: true,
      failed: false,
      events: [],
      totalPublished: 0,
      kategori: "semua",
      status: "semua",
    }),
  },
);

const configured = computed(() => data.value?.configured ?? true);
const failed = computed(() => data.value?.failed ?? false);
const hasil = computed(() => data.value?.events ?? []);
const totalPublished = computed(() => data.value?.totalPublished ?? 0);
const adaFilter = computed(
  () => kategoriAktif.value !== "semua" || statusAktif.value !== "semua",
);
const categoryChips = ["semua", ...EVENT_CATEGORIES] as const;

function hrefDengan(patch: { kategori?: string; status?: string }): string {
  const next = new URLSearchParams();
  const kategori = patch.kategori ?? kategoriAktif.value;
  const status = patch.status ?? statusAktif.value;
  if (kategori !== "semua") next.set("kategori", kategori);
  if (status !== "semua") next.set("status", status);
  const query = next.toString();
  return query ? `/kegiatan?${query}` : "/kegiatan";
}

function chipClasses(active: boolean, extraClass?: string): string {
  return cn(
    "pressable inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm",
    active
      ? "bg-gold-300 font-medium text-navy-950"
      : "bg-white text-navy-700 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:text-navy-950",
    extraClass,
  );
}
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Kegiatan"
      title="Kegiatan Rohkris"
      description="Telusuri kegiatan yang akan datang maupun yang sudah terlaksana. Klik kartu untuk membaca detail dan cara mendaftar."
    />

    <!-- Toolbar filter melayang di tepi bawah header -->
    <div class="relative z-10 mx-auto -mt-8 max-w-6xl px-4 sm:-mt-10 sm:px-8">
      <div class="rounded-bar bg-white p-4 shadow-float sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-3 px-1 pb-4">
          <p class="inline-flex items-center gap-3 text-sm font-medium text-navy-950">
            <span class="grid size-11 place-items-center rounded-full bg-navy-100">
              <UiIcon name="filter" class="size-[1.1rem]" />
            </span>
            Saring kegiatan
          </p>
          <NuxtLink
            v-if="adaFilter"
            to="/kegiatan"
            class="pressable inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-navy-700 hover:bg-navy-50 hover:text-navy-950"
          >
            <UiIcon name="close" class="size-4" />
            Atur ulang
          </NuxtLink>
        </div>

        <div class="space-y-5 border-t border-navy-100 pt-5">
          <!-- Filter kategori -->
          <section
            aria-labelledby="filter-kategori"
            class="grid gap-3 md:grid-cols-[7.5rem_1fr] md:items-start"
          >
            <h2 id="filter-kategori" class="px-1 pt-2.5 text-base font-semibold text-navy-950">
              Kategori
            </h2>
            <ul class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
              <li v-for="kategori in categoryChips" :key="kategori" class="shrink-0">
                <NuxtLink
                  :to="hrefDengan({ kategori })"
                  :aria-current="kategori === kategoriAktif ? 'true' : undefined"
                  :class="chipClasses(kategori === kategoriAktif, 'capitalize')"
                >
                  <UiIcon
                    :name="kategori === 'semua' ? 'grid' : getCategoryInfo(kategori).icon"
                    class="size-4"
                    :stroke-width="1.6"
                  />
                  {{ kategori === "semua" ? "Semua Kategori" : kategori }}
                </NuxtLink>
              </li>
            </ul>
          </section>

          <!-- Filter status -->
          <section
            aria-labelledby="filter-status"
            class="grid gap-3 md:grid-cols-[7.5rem_1fr] md:items-start"
          >
            <h2 id="filter-status" class="px-1 pt-2.5 text-base font-semibold text-navy-950">
              Status
            </h2>
            <ul class="flex flex-wrap gap-2">
              <li v-for="item in STATUS_FILTERS" :key="item.value" class="shrink-0">
                <NuxtLink
                  :to="hrefDengan({ status: item.value })"
                  :aria-current="item.value === statusAktif ? 'true' : undefined"
                  :class="chipClasses(item.value === statusAktif)"
                >
                  {{ item.label }}
                </NuxtLink>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>

    <div class="mx-auto max-w-7xl space-y-10 px-4 pb-8 pt-14 sm:px-8 sm:pt-16">
      <UiSetupNotice v-if="!configured" />

      <div>
        <UiErrorState v-if="failed" />
        <UiEmptyState
          v-else-if="hasil.length === 0"
          title="Tidak ada kegiatan yang cocok"
          :description="
            totalPublished === 0
              ? 'Belum ada kegiatan yang diterbitkan. Silakan kembali lagi nanti.'
              : 'Coba ubah filter kategori atau status untuk melihat kegiatan lainnya.'
          "
        >
          <template v-if="totalPublished > 0" #action>
            <UiButtonLink href="/kegiatan" variant="secondary">
              Hapus filter
            </UiButtonLink>
          </template>
        </UiEmptyState>
        <template v-else>
          <div class="mb-8 flex flex-wrap items-end justify-between gap-3">
            <h2 class="text-2xl font-bold tracking-heading text-navy-950 sm:text-3xl">
              Daftar Kegiatan
            </h2>
            <p class="text-sm text-navy-600" role="status">
              Menampilkan
              <span class="font-semibold text-navy-950">{{ hasil.length }}</span> kegiatan{{
                kategoriAktif !== "semua" ? ` kategori ${kategoriAktif}` : ""
              }}.
            </p>
          </div>
          <SiteEventCardGrid :events="hasil" />
        </template>
      </div>
    </div>
  </div>
</template>
