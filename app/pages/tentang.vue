<!-- File: app/pages/tentang.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { PublicBootstrapResponse, UiIconName } from "#shared/types/ui";

const PAGE_DESCRIPTION =
  "Mengenal Rohkris SMK Penus (Rohani Kristen SMK Plus Pelita Nusantara): profil, visi, misi, nilai, dan kegiatan pembinaan iman siswa.";

const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

useHead({
  title: "Tentang",
  meta: [
    { key: "description", name: "description", content: PAGE_DESCRIPTION },
    {
      key: "og:title",
      property: "og:title",
      content: "Tentang \u2014 Rohkris SMK Penus",
    },
    { key: "og:description", property: "og:description", content: PAGE_DESCRIPTION },
    { key: "og:url", property: "og:url", content: `${siteUrl}/tentang` },
    {
      key: "twitter:title",
      name: "twitter:title",
      content: "Tentang \u2014 Rohkris SMK Penus",
    },
    { key: "twitter:description", name: "twitter:description", content: PAGE_DESCRIPTION },
  ],
  link: [{ key: "canonical", rel: "canonical", href: `${siteUrl}/tentang` }],
});

const { data, error, refresh } = await useAsyncData<PublicBootstrapResponse>(
  "site-bootstrap",
  () => $fetch<PublicBootstrapResponse>("/api/public/bootstrap"),
  {
    getCachedData: (key, nuxtApp) =>
      nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
    default: () => ({ configured: true, settings: {}, aboutBodyHtml: "" }),
  },
);

const failed = computed(() => Boolean(error.value));

const settings = computed(() => data.value?.settings ?? {});
const isiHtml = computed(() => data.value?.aboutBodyHtml ?? "");

const nilaiCards = computed(() => {
  const items: Array<{ judul: string; isi: string; icon: UiIconName }> = [];
  if (settings.value.about_vision) {
    items.push({ judul: "Visi", isi: settings.value.about_vision, icon: "compass" });
  }
  if (settings.value.about_mission) {
    items.push({ judul: "Misi", isi: settings.value.about_mission, icon: "hand-heart" });
  }
  if (settings.value.about_values) {
    items.push({ judul: "Nilai Kami", isi: settings.value.about_values, icon: "star" });
  }
  return items;
});

const adaKonten = computed(() =>
  Boolean(
    settings.value.about_body ||
      settings.value.about_vision ||
      settings.value.about_mission ||
      settings.value.about_values,
  ),
);
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Tentang Kami"
      title="Rohani Kristen SMK PLUS PELITA NUSANTARA"
      :description="settings.site_tagline ?? 'Bertumbuh bersama dalam iman, kasih, dan pelayanan.'"
      :breadcrumb="[{ href: '/', label: 'Beranda' }, { label: 'Tentang' }]"
    />

    <div class="mx-auto max-w-7xl space-y-20 px-4 pt-16 sm:space-y-24 sm:px-8 sm:pt-20">
      <section
        v-if="isiHtml"
        aria-labelledby="judul-profil"
        class="grid gap-8 lg:grid-cols-12 lg:gap-12"
      >
        <div class="lg:col-span-4">
          <div class="lg:sticky lg:top-28">
            <h2
              id="judul-profil"
              class="text-3xl font-bold leading-tight tracking-heading text-navy-950 text-balance sm:text-[2.125rem]"
            >
              Profil Rohkris
            </h2>
            <p class="mt-2.5 text-lg text-navy-600">
              Satu keluarga yang bertumbuh dan melayani bersama.
            </p>
          </div>
        </div>
        <div class="lg:col-span-8">
          <div class="rounded-panel border border-navy-200/80 bg-white px-6 py-8 sm:px-10 sm:py-10">
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div class="prose-rohkris text-navy-800" v-html="isiHtml" />
          </div>
        </div>
      </section>

      <section v-if="nilaiCards.length > 0" aria-labelledby="judul-nilai">
        <SiteSectionHeading
          id="judul-nilai"
          title="Visi, Misi, dan Nilai"
          description="Pegangan yang menuntun setiap ibadah, kegiatan, dan pelayanan Rohkris."
        />
        <ul class="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <li
            v-for="item in nilaiCards"
            :key="item.judul"
            class="flex flex-col rounded-card border border-navy-200/80 bg-white p-6 sm:p-7"
          >
            <UiIcon :name="item.icon" class="size-11 text-navy-950" :stroke-width="1.4" />
            <h3 class="mt-7 text-xl font-semibold tracking-heading text-navy-950">
              {{ item.judul }}
            </h3>
            <p class="mt-2.5 whitespace-pre-line leading-relaxed text-navy-600">
              {{ item.isi }}
            </p>
          </li>
        </ul>
      </section>

      <UiErrorState v-if="failed">
        <template #action>
          <UiButton variant="secondary" @click="refresh()">
            Coba lagi
          </UiButton>
        </template>
      </UiErrorState>

      <section v-if="!failed && !adaKonten" aria-labelledby="judul-profil-kosong">
        <h2 id="judul-profil-kosong" class="sr-only">
          Profil Rohkris
        </h2>
        <UiEmptyState
          icon="cross"
          title="Profil Rohkris belum diisi"
          description="Pengurus dapat melengkapi visi, misi, nilai, dan profil Rohkris melalui panel admin pada menu Pengaturan."
        />
      </section>
    </div>

    <!-- Pita ajakan -->
    <div class="mt-20 px-3 sm:mt-24 sm:px-5">
      <section
        aria-labelledby="judul-ajakan"
        class="mx-auto max-w-7xl rounded-hero bg-navy-950 px-6 py-14 text-white sm:px-14 sm:py-16"
      >
        <div class="grid items-end gap-10 lg:grid-cols-12">
          <div class="lg:col-span-7">
            <p class="text-sm font-medium text-gold-300">Mari Bergabung</p>
            <h2
              id="judul-ajakan"
              class="mt-4 text-3xl font-bold leading-[1.1] tracking-heading text-balance sm:text-5xl"
            >
              Ingin ikut kegiatan Rohkris?
            </h2>
            <p class="mt-5 max-w-xl leading-relaxed text-white/70">
              Semua siswa dipersilakan bergabung dalam ibadah dan kegiatan pelayanan kami.
            </p>
          </div>
          <div class="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
            <UiButtonLink href="/kegiatan" variant="gold" size="lg">
              Lihat Kegiatan
              <UiIcon name="arrow-right" class="size-4" />
            </UiButtonLink>
            <UiButtonLink href="/kontak" variant="glass" size="lg">
              <UiIcon name="mail" class="size-4" />
              Hubungi Kami
            </UiButtonLink>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
