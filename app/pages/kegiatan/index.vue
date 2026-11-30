<!-- File: app/pages/kegiatan/index.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";

import type { EventWithForm } from "#shared/types/db";

type PublicEventsResponse = {
  configured: boolean;
  failed: boolean;
  nowIso?: string;
  events: EventWithForm[];
  totalPublished: number;
  kategori: string;
  status: string;
};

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

const kataKunci = ref(
  typeof route.query.q === "string" ? route.query.q.trim() : "",
);

watch(
  () => route.query.q,
  (val) => {
    const next = typeof val === "string" ? val.trim() : "";
    if (next !== kataKunci.value) {
      kataKunci.value = next;
    }
  },
);

const { data, error, pending, refresh } = await useAsyncData<PublicEventsResponse>(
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
      nowIso: undefined,
      events: [],
      totalPublished: 0,
      kategori: "semua",
      status: "semua",
    }),
  },
);

const configured = computed(() => data.value?.configured ?? true);
const failed = computed(() => Boolean(error.value) || (data.value?.failed ?? false));
const nowIso = computed(() => data.value?.nowIso);
const hasilServer = computed(() => data.value?.events ?? []);
const totalPublished = computed(() => data.value?.totalPublished ?? 0);

const hasil = computed(() => {
  const q = kataKunci.value.trim().toLowerCase();
  if (!q) return hasilServer.value;
  return hasilServer.value.filter((item) => {
    const haystack = [item.title, item.summary, item.location, item.category]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
});

async function resetSemuaFilter() {
  kataKunci.value = "";
  if (kategoriAktif.value !== "semua" || statusAktif.value !== "semua") {
    await navigateTo("/kegiatan");
  }
}
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Kegiatan"
      title="Kegiatan Rohkris"
      description="Telusuri kegiatan yang akan datang maupun yang sudah terlaksana. Klik kartu untuk membaca detail dan cara mendaftar."
    />

    <!-- Bilah filter 1-tombol + pencarian cepat di tengah dengan laci beruntun & pil terbang 2D -->
    <SiteFilterKegiatanBar
      v-model:kata-kunci="kataKunci"
      :kategori-aktif="kategoriAktif"
      :status-aktif="statusAktif"
      :total-hasil="hasil.length"
      @reset="resetSemuaFilter"
    />

    <div class="mx-auto max-w-7xl space-y-10 px-4 pb-8 pt-14 sm:px-8 sm:pt-16">
      <UiSetupNotice v-if="!configured" />

      <div>
        <UiCardGridSkeleton v-if="pending" :count="6" />
        <UiErrorState v-else-if="failed">
          <template #action>
            <UiButton variant="secondary" @click="refresh()">
              Coba lagi
            </UiButton>
          </template>
        </UiErrorState>
        <UiEmptyState
          v-else-if="hasil.length === 0"
          title="Tidak ada kegiatan yang cocok"
          :description="
            totalPublished === 0
              ? 'Belum ada kegiatan yang diterbitkan. Silakan kembali lagi nanti.'
              : 'Coba ubah kata kunci pencarian, kategori, atau status untuk melihat kegiatan lainnya.'
          "
        >
          <template v-if="totalPublished > 0" #action>
            <UiButton variant="secondary" @click="resetSemuaFilter">
              Hapus filter
            </UiButton>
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
              }}{{ kataKunci.trim() ? ` untuk "${kataKunci.trim()}"` : "" }}.
            </p>
          </div>
          <SiteEventCardGrid
            :key="`${kategoriAktif}-${statusAktif}`"
            :events="hasil"
            :now-iso="nowIso"
          />
        </template>
      </div>
    </div>
  </div>
</template>
