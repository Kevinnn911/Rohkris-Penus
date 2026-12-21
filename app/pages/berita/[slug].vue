<!-- File: app/pages/berita/[slug].vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { EventRow, NewsPostRow } from "#shared/types/db";
import { buildNewsArticleJsonLd, serializeJsonLd } from "#shared/utils/structured-data";
import { toAbsoluteUrl } from "#shared/utils/url";

definePageMeta({
  key: (route) => route.fullPath,
});

type PublicBeritaDetailResponse = {
  post: NewsPostRow;
  bodyHtml: string;
  plainDescription: string;
  relatedEvent: EventRow | null;
  relatedPosts: NewsPostRow[];
};

const route = useRoute();
const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

const slug = computed(() => String(route.params.slug ?? ""));

const { data, error } = await useAsyncData<PublicBeritaDetailResponse>(
  () => `public-berita-${slug.value}`,
  () =>
    $fetch<PublicBeritaDetailResponse>(
      `/api/public/berita/${encodeURIComponent(slug.value)}`,
    ),
  {
    watch: [slug],
  },
);

if (error.value || !data.value) {
  const errObj = error.value as { statusCode?: number; status?: number } | null;
  const errCode = errObj?.statusCode ?? errObj?.status ?? 404;
  throw createError({
    statusCode: errCode === 404 ? 404 : 503,
    statusMessage:
      errCode === 404
        ? "Berita tidak ditemukan"
        : "Gagal memuat berita. Silakan coba lagi.",
    fatal: true,
  });
}

const detail = computed(() => data.value!);
const post = computed(() => detail.value.post);
const eventTerkait = computed(() => detail.value.relatedEvent);
const beritaTerkait = computed(() => detail.value.relatedPosts ?? []);
const canonicalBeritaUrl = computed(
  () => `${siteUrl}/berita/${encodeURIComponent(post.value.slug)}`,
);

useHead(() => {
  const item = post.value;
  const desc = detail.value.plainDescription;
  const canonicalUrl = `${siteUrl}/berita/${encodeURIComponent(item.slug)}`;
  const absoluteCover = toAbsoluteUrl(siteUrl, item.cover_image_url);
  const metaTags = [
    { key: "description", name: "description", content: desc },
    { key: "og:title", property: "og:title", content: item.title },
    { key: "og:description", property: "og:description", content: desc },
    { key: "og:type", property: "og:type", content: "article" },
    { key: "og:url", property: "og:url", content: canonicalUrl },
    { key: "twitter:title", name: "twitter:title", content: item.title },
    { key: "twitter:description", name: "twitter:description", content: desc },
    ...(item.published_at
      ? [{ key: "article:published_time", property: "article:published_time", content: item.published_at }]
      : []),
    ...(absoluteCover
      ? [
          { key: "og:image", property: "og:image", content: absoluteCover },
          { key: "twitter:image", name: "twitter:image", content: absoluteCover },
        ]
      : []),
  ];

  const jsonLd = buildNewsArticleJsonLd({
    post: item,
    siteUrl,
    description: desc,
    imageUrl: absoluteCover,
  });

  return {
    title: item.title,
    meta: metaTags,
    link: [{ key: "canonical", rel: "canonical", href: canonicalUrl }],
    script: [
      {
        key: "article-json-ld",
        type: "application/ld+json",
        innerHTML: serializeJsonLd(jsonLd),
      },
    ],
  };
});
</script>

<template>
  <article>
    <SitePageHeader
      eyebrow="Berita &amp; Recap"
      :title="post.title"
      :description="post.excerpt ?? undefined"
    >
      <div class="flex flex-wrap items-center justify-center gap-2.5 text-sm">
        <span
          v-if="post.published_at"
          class="inline-flex items-center gap-2 font-medium text-navy-700"
        >
          <UiIcon name="calendar" class="size-4 text-navy-500" />
          <span class="sr-only">Diterbitkan </span>
          <time :datetime="toDateTimeAttr(post.published_at)">
            {{ formatTanggal(post.published_at) }}
          </time>
        </span>
      </div>
    </SitePageHeader>

    <div
      v-if="post.cover_image_url"
      class="relative z-10 mx-auto -mt-8 max-w-6xl px-4 sm:-mt-12 sm:px-8"
    >
      <div class="overflow-hidden rounded-panel bg-white p-2.5 shadow-float">
        <div class="relative aspect-[16/9] overflow-hidden rounded-panel-inner bg-navy-100">
          <SiteCoverImage
            :src="post.cover_image_url"
            :alt="`Sampul berita ${post.title}`"
            :layout="post.cover_image_layout"
            loading="eager"
            class="absolute inset-0"
          />
        </div>
      </div>
    </div>

    <div class="mx-auto max-w-4xl px-4 pb-8 pt-12 sm:px-8 sm:pt-16">
      <div
        v-if="detail.bodyHtml"
        class="rounded-panel border border-navy-200/80 bg-white px-5 py-9 sm:px-12 sm:py-14"
      >
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="prose-rohkris mx-auto max-w-3xl text-navy-800 [&>:first-child]:mt-0" v-html="detail.bodyHtml" />
      </div>
      <div
        v-else
        class="flex items-center gap-4 rounded-card border border-navy-200/80 bg-white p-5 sm:p-6"
      >
        <span class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-100 text-navy-950">
          <UiIcon name="info" class="size-5" />
        </span>
        <p class="text-navy-600">Isi berita belum tersedia.</p>
      </div>

      <aside
        v-if="eventTerkait"
        aria-labelledby="judul-kegiatan-terkait"
        class="mt-8 rounded-bar border border-navy-200/80 bg-white p-5 sm:p-7"
      >
        <div class="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex min-w-0 items-start gap-4">
            <span class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80">
              <UiIcon name="calendar" class="size-5" />
            </span>
            <div class="min-w-0">
              <h2 id="judul-kegiatan-terkait" class="text-sm font-medium text-navy-600">
                Kegiatan terkait
              </h2>
              <p class="mt-1 text-xl font-bold leading-snug tracking-heading text-navy-950 text-balance [overflow-wrap:anywhere]">
                {{ eventTerkait.title }}
              </p>
            </div>
          </div>
          <UiButtonLink
            :href="`/kegiatan/${eventTerkait.slug}`"
            variant="primary"
            class="shrink-0 self-start sm:self-center"
          >
            Lihat detail kegiatan
            <UiIcon name="arrow-right" class="size-4" />
          </UiButtonLink>
        </div>
      </aside>

      <div class="mt-8 rounded-card border border-navy-200/80 bg-white p-5 sm:p-6">
        <SiteEventCalendarShare
          :title="post.title"
          :slug="post.slug"
          :description="detail.plainDescription"
          :share-url="canonicalBeritaUrl"
          heading="Bagikan berita ini"
        />
      </div>

      <div class="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-navy-200/80 pt-8">
        <NuxtLink
          to="/berita"
          class="pressable group inline-flex min-h-11 items-center gap-2 rounded-full bg-white pl-1.5 pr-5 text-sm font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:ring-navy-300"
        >
          <span
            aria-hidden="true"
            class="grid size-8 place-items-center rounded-full bg-navy-100 transition-colors duration-200 group-hover:bg-navy-200"
          >
            <UiIcon
              name="arrow-left"
              class="size-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
            />
          </span>
          Kembali ke daftar berita
        </NuxtLink>
        <NuxtLink
          to="/dokumentasi"
          class="group inline-flex min-h-11 items-center gap-2 px-1 text-sm font-medium text-navy-950 underline decoration-navy-300 underline-offset-[6px] transition-colors hover:decoration-navy-950"
        >
          Lihat dokumentasi kegiatan
          <UiIcon
            name="arrow-right"
            class="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
          />
        </NuxtLink>
      </div>
    </div>

    <section
      v-if="beritaTerkait.length > 0"
      aria-labelledby="judul-berita-lainnya"
      class="mx-auto max-w-6xl px-4 pb-8 pt-16 sm:px-8 sm:pt-20"
    >
      <SiteSectionHeading
        id="judul-berita-lainnya"
        title="Berita Lainnya"
        description="Cerita dan rekap lain dari kegiatan Rohkris"
      >
        <template #action>
          <SiteArrowLink href="/berita">Semua berita</SiteArrowLink>
        </template>
      </SiteSectionHeading>
      <ul class="mt-9 grid gap-5 md:grid-cols-3">
        <li
          v-for="item in beritaTerkait"
          :key="item.id"
          class="card-interactive group relative flex flex-col rounded-card border border-navy-200/80 bg-white p-2.5"
        >
          <div
            v-if="item.cover_image_url"
            class="relative aspect-[16/10] overflow-hidden rounded-inner bg-navy-100"
          >
            <SiteCoverImage
              :src="item.cover_image_url"
              alt=""
              :layout="item.cover_image_layout"
              hover-scale
              class="absolute inset-0"
            />
          </div>
          <div class="flex flex-1 flex-col px-3 pb-3 pt-4">
            <p class="text-xs text-navy-500">
              {{ formatTanggalSingkat(item.published_at) ?? "Tanggal belum diatur" }}
            </p>
            <h3 class="mt-2 text-lg font-semibold leading-snug tracking-heading text-navy-950 [overflow-wrap:anywhere]">
              <NuxtLink :to="`/berita/${item.slug}`" class="after:absolute after:inset-0">
                {{ item.title }}
              </NuxtLink>
            </h3>
            <p v-if="item.excerpt" class="mt-2 line-clamp-3 text-sm leading-relaxed text-navy-600">
              {{ item.excerpt }}
            </p>
            <span class="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-medium text-navy-950">
              Baca selengkapnya
              <UiIcon
                name="arrow-right"
                class="size-4 transition-[translate] duration-200 ease-out group-hover:translate-x-1"
              />
            </span>
          </div>
        </li>
      </ul>
    </section>
  </article>
</template>
