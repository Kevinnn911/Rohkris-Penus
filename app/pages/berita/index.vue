<!-- File: app/pages/berita/index.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { NewsPostRow } from "#shared/types/db";

type PublicBeritaResponse = {
  configured: boolean;
  failed: boolean;
  posts: NewsPostRow[];
};

const PAGE_DESCRIPTION =
  "Berita dan recap kegiatan Rohani Kristen SMK PLUS PELITA NUSANTARA.";

const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

useHead({
  title: "Berita",
  meta: [
    { key: "description", name: "description", content: PAGE_DESCRIPTION },
    { key: "og:title", property: "og:title", content: "Berita \u2014 Rohkris SMK Penus" },
    { key: "og:description", property: "og:description", content: PAGE_DESCRIPTION },
    { key: "og:url", property: "og:url", content: `${siteUrl}/berita` },
    { key: "twitter:title", name: "twitter:title", content: "Berita \u2014 Rohkris SMK Penus" },
    { key: "twitter:description", name: "twitter:description", content: PAGE_DESCRIPTION },
  ],
  link: [{ key: "canonical", rel: "canonical", href: `${siteUrl}/berita` }],
});

const { data, error, refresh } = await useAsyncData<PublicBeritaResponse>(
  "public-berita",
  () => $fetch<PublicBeritaResponse>("/api/public/berita"),
  {
    default: () => ({ configured: true, failed: false, posts: [] }),
  },
);

const failed = computed(() => Boolean(error.value) || (data.value?.failed ?? false));
const berita = computed(() => data.value?.posts ?? []);
const utama = computed(() => berita.value[0]);
const lainnya = computed(() => berita.value.slice(1));
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Kabar Rohkris"
      title="Berita &amp; Recap"
      description="Cerita dan rangkuman dari kegiatan Rohkris yang telah terlaksana."
      :breadcrumb="[{ href: '/', label: 'Beranda' }, { label: 'Berita' }]"
    />

    <div class="mx-auto max-w-7xl px-4 pb-8 pt-16 sm:px-8 sm:pt-20">
      <UiErrorState v-if="failed">
        <template #action>
          <UiButton variant="secondary" @click="refresh()">
            Coba lagi
          </UiButton>
        </template>
      </UiErrorState>
      <UiEmptyState
        v-else-if="!utama"
        icon="newspaper"
        title="Belum ada berita"
        description="Recap kegiatan akan dipublikasikan di sini setelah kegiatan terlaksana."
      >
        <template #action>
          <UiButtonLink href="/kegiatan" variant="secondary">
            Lihat kegiatan
            <UiIcon name="arrow-right" class="size-4" />
          </UiButtonLink>
        </template>
      </UiEmptyState>

      <div v-else class="space-y-20 sm:space-y-24">
        <section aria-labelledby="judul-berita-terbaru">
          <SiteSectionHeading
            id="judul-berita-terbaru"
            eyebrow="Terbaru"
            title="Kabar Terkini"
            description="Recap kegiatan yang paling baru dipublikasikan."
          />
          <div class="mt-10 animate-fade-up">
            <article class="card-interactive group relative grid gap-2 rounded-panel border border-navy-200/80 bg-white p-2.5 lg:grid-cols-12 lg:gap-4">
              <div class="relative aspect-[16/10] overflow-hidden rounded-panel-inner bg-navy-100 lg:col-span-7 lg:aspect-auto lg:min-h-[26rem]">
                <img
                  v-if="utama.cover_image_url"
                  :src="utama.cover_image_url"
                  :alt="`Sampul berita ${utama.title}`"
                  loading="lazy"
                  decoding="async"
                  class="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] lg:absolute lg:inset-0"
                >
                <div
                  v-else
                  class="flex size-full flex-col items-center justify-center gap-3 bg-mist lg:absolute lg:inset-0"
                >
                  <UiIcon
                    name="newspaper"
                    class="size-14 text-navy-950/80"
                    :stroke-width="1.2"
                  />
                  <span class="text-xs text-navy-600">Sampul belum tersedia</span>
                </div>
                <SiteTag tone="kuning" class="absolute left-4 top-4 shadow-sm">
                  Terbaru
                </SiteTag>
              </div>

              <div class="flex flex-col px-4 pb-4 pt-4 sm:px-6 sm:pb-6 lg:col-span-5 lg:py-8 lg:pl-4 lg:pr-8">
                <p
                  v-if="utama.published_at"
                  class="inline-flex items-center gap-2 self-start rounded-full bg-navy-100 px-3 py-1 text-xs font-medium text-navy-700"
                >
                  <UiIcon name="calendar" class="size-3.5" />
                  <time :datetime="toDateTimeAttr(utama.published_at)">
                    {{ formatTanggal(utama.published_at) }}
                  </time>
                </p>
                <h3 class="mt-5 text-3xl font-bold leading-[1.1] tracking-display text-navy-950 text-balance [overflow-wrap:anywhere] sm:text-[2.5rem]">
                  <NuxtLink
                    :to="`/berita/${utama.slug}`"
                    class="after:absolute after:inset-0 after:rounded-panel"
                  >
                    {{ utama.title }}
                  </NuxtLink>
                </h3>
                <p v-if="utama.excerpt" class="mt-4 text-base leading-relaxed text-navy-600 sm:text-lg">
                  {{ utama.excerpt }}
                </p>
                <div aria-hidden="true" class="min-h-8 flex-1" />
                <span class="inline-flex min-h-11 items-center gap-3 self-start rounded-full bg-navy-950 py-1.5 pl-5 pr-1.5 text-sm font-medium text-white transition-colors group-hover:bg-navy-800">
                  Baca selengkapnya
                  <span
                    aria-hidden="true"
                    class="grid size-8 place-items-center rounded-full bg-gold-300 text-navy-950"
                  >
                    <UiIcon
                      name="arrow-right"
                      class="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                    />
                  </span>
                </span>
              </div>
            </article>
          </div>
        </section>

        <section v-if="lainnya.length > 0" aria-labelledby="judul-berita-lainnya">
          <SiteSectionHeading
            id="judul-berita-lainnya"
            eyebrow="Arsip"
            title="Kabar Lainnya"
            description="Jejak cerita dari kegiatan-kegiatan sebelumnya."
          />
          <ul class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <li
              v-for="(post, idx) in lainnya"
              :key="post.id"
              class="flex animate-fade-up"
              :style="{ animationDelay: `${Math.min(idx, 8) * 40}ms` }"
            >
              <article class="card-interactive group relative flex w-full flex-col rounded-card border border-navy-200/80 bg-white p-2.5">
                <div class="relative aspect-[4/3] overflow-hidden rounded-inner bg-navy-100">
                  <img
                    v-if="post.cover_image_url"
                    :src="post.cover_image_url"
                    :alt="`Sampul berita ${post.title}`"
                    loading="lazy"
                    decoding="async"
                    class="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  >
                  <div v-else class="flex size-full flex-col items-center justify-center gap-3 bg-mist">
                    <UiIcon
                      name="newspaper"
                      class="size-14 text-navy-950/80"
                      :stroke-width="1.2"
                    />
                    <span class="text-xs text-navy-600">Sampul belum tersedia</span>
                  </div>
                </div>
                <div class="flex flex-1 flex-col px-3 pb-3 pt-4">
                  <p
                    v-if="post.published_at"
                    class="inline-flex items-center gap-2 self-start rounded-full bg-navy-100 px-3 py-1 text-xs font-medium text-navy-700"
                  >
                    <UiIcon name="calendar" class="size-3.5" />
                    <time :datetime="toDateTimeAttr(post.published_at)">
                      {{ formatTanggal(post.published_at) }}
                    </time>
                  </p>
                  <h3 class="mt-3 text-lg font-semibold leading-snug tracking-heading text-navy-950 text-balance [overflow-wrap:anywhere]">
                    <NuxtLink
                      :to="`/berita/${post.slug}`"
                      class="after:absolute after:inset-0 after:rounded-card"
                    >
                      {{ post.title }}
                    </NuxtLink>
                  </h3>
                  <p v-if="post.excerpt" class="mt-2 text-sm leading-relaxed text-navy-600">
                    {{ post.excerpt }}
                  </p>
                  <div aria-hidden="true" class="min-h-5 flex-1" />
                  <div class="flex items-center justify-between gap-3">
                    <span class="text-sm font-medium text-navy-950">Baca selengkapnya</span>
                    <span
                      aria-hidden="true"
                      class="grid size-10 shrink-0 place-items-center rounded-full bg-navy-100 text-navy-950 transition-colors duration-200 group-hover:bg-navy-200"
                    >
                      <UiIcon
                        name="arrow-right"
                        class="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                      />
                    </span>
                  </div>
                </div>
              </article>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>
