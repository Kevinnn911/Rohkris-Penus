<!-- File: app/pages/dokumentasi.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { MediaItemRow } from "#shared/types/db";

type PublicDokumentasiResponse = {
  configured: boolean;
  failed: boolean;
  media: MediaItemRow[];
};

const PAGE_DESCRIPTION =
  "Galeri dokumentasi kegiatan Rohani Kristen SMK PLUS PELITA NUSANTARA: ibadah, Natal, Paskah, retreat, dan pelayanan.";

const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

useHead({
  title: "Dokumentasi",
  meta: [
    { key: "description", name: "description", content: PAGE_DESCRIPTION },
    { key: "og:title", property: "og:title", content: "Dokumentasi \u2014 Rohkris SMK Penus" },
    { key: "og:description", property: "og:description", content: PAGE_DESCRIPTION },
    { key: "og:url", property: "og:url", content: `${siteUrl}/dokumentasi` },
    { key: "twitter:title", name: "twitter:title", content: "Dokumentasi \u2014 Rohkris SMK Penus" },
    { key: "twitter:description", name: "twitter:description", content: PAGE_DESCRIPTION },
  ],
  link: [{ key: "canonical", rel: "canonical", href: `${siteUrl}/dokumentasi` }],
});

const { data, error, refresh } = await useAsyncData<PublicDokumentasiResponse>(
  "public-dokumentasi",
  () => $fetch<PublicDokumentasiResponse>("/api/public/dokumentasi"),
  {
    default: () => ({ configured: true, failed: false, media: [] }),
  },
);

const failed = computed(() => Boolean(error.value) || (data.value?.failed ?? false));
const media = computed(() => data.value?.media ?? []);
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Galeri"
      title="Dokumentasi Kegiatan"
      description="Kumpulan momen kegiatan Rohkris. Klik gambar untuk memperbesar."
      :breadcrumb="[{ href: '/', label: 'Beranda' }, { label: 'Dokumentasi' }]"
    >
      <p
        v-if="!failed && media.length > 0"
        class="inline-flex min-h-9 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-navy-950 shadow-soft"
      >
        <UiIcon name="image" class="size-4 text-navy-500" />
        {{ media.length }} momen terdokumentasi
      </p>
    </SitePageHeader>

    <div class="mx-auto max-w-7xl px-4 pb-8 pt-16 sm:px-8 sm:pt-20">
      <UiErrorState v-if="failed">
        <template #action>
          <UiButton variant="secondary" @click="refresh()">
            Coba lagi
          </UiButton>
        </template>
      </UiErrorState>
      <UiEmptyState
        v-else-if="media.length === 0"
        icon="image"
        title="Belum ada dokumentasi"
        description="Foto kegiatan akan tampil di sini setelah pengurus mengunggahnya."
      >
        <template #action>
          <UiButtonLink href="/kegiatan" variant="secondary">
            Lihat kegiatan
            <UiIcon name="arrow-right" class="size-4" />
          </UiButtonLink>
        </template>
      </UiEmptyState>

      <section v-else aria-labelledby="judul-galeri">
        <SiteSectionHeading
          id="judul-galeri"
          eyebrow="Galeri"
          title="Momen Bersama"
          description="Ibadah, perayaan, retreat, dan pelayanan yang telah kita lalui."
        />
        <div class="mt-10">
          <SiteLightbox :items="media" />
        </div>
      </section>
    </div>
  </div>
</template>
