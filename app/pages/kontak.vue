<!-- File: app/pages/kontak.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { PublicBootstrapResponse, UiIconName } from "#shared/types/ui";

const SOSIAL: ReadonlyArray<{
  key: "instagram_url" | "youtube_url" | "tiktok_url" | "whatsapp_url";
  label: string;
  icon: UiIconName;
}> = [
  { key: "instagram_url", label: "Instagram", icon: "instagram" },
  { key: "youtube_url", label: "YouTube", icon: "youtube" },
  { key: "tiktok_url", label: "TikTok", icon: "music" },
  { key: "whatsapp_url", label: "WhatsApp", icon: "chat" },
];

const LINGKARAN =
  "grid size-11 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80";

const PAGE_DESCRIPTION =
  "Hubungi pengurus Rohani Kristen SMK PLUS PELITA NUSANTARA melalui email, telepon, atau media sosial.";

const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

useHead({
  title: "Kontak",
  meta: [
    { key: "description", name: "description", content: PAGE_DESCRIPTION },
    { key: "og:title", property: "og:title", content: "Kontak \u2014 Rohkris SMK Penus" },
    { key: "og:description", property: "og:description", content: PAGE_DESCRIPTION },
    { key: "og:url", property: "og:url", content: `${siteUrl}/kontak` },
    { key: "twitter:title", name: "twitter:title", content: "Kontak \u2014 Rohkris SMK Penus" },
    { key: "twitter:description", name: "twitter:description", content: PAGE_DESCRIPTION },
  ],
  link: [{ key: "canonical", rel: "canonical", href: `${siteUrl}/kontak` }],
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
const telHref = computed(() => {
  const raw = settings.value.contact_phone?.trim();
  if (!raw) return null;
  const cleaned = raw.replace(/[^+\d]/g, "");
  return cleaned.length >= 6 ? `tel:${cleaned}` : null;
});
const sosialAktif = computed(() =>
  SOSIAL.flatMap((item) => {
    const href = settings.value[item.key];
    return href ? [{ ...item, href }] : [];
  }),
);
const adaKontak = computed(() =>
  Boolean(settings.value.contact_email || settings.value.contact_phone),
);
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Hubungi Kami"
      title="Kontak"
      description="Punya pertanyaan tentang kegiatan Rohkris? Hubungi pengurus melalui kanal berikut."
      :breadcrumb="[{ href: '/', label: 'Beranda' }, { label: 'Kontak' }]"
    />

    <div class="mx-auto max-w-6xl space-y-20 px-4 pb-8 pt-16 sm:px-8 sm:pt-20">
      <section v-if="adaKontak" aria-labelledby="judul-kontak">
        <SiteSectionHeading
          id="judul-kontak"
          title="Kontak Langsung"
          description="Pengurus siap menjawab pertanyaan Anda."
        />
        <dl class="mt-9 grid gap-5 sm:grid-cols-2">
          <div
            v-if="settings.contact_email"
            class="flex min-w-0 flex-col rounded-card border border-navy-200/80 bg-white p-6 sm:p-7"
          >
            <dt>
              <span aria-hidden="true" :class="LINGKARAN">
                <UiIcon name="mail" class="size-5" />
              </span>
              <span class="mt-6 block text-lg font-semibold text-navy-950">
                Email
              </span>
            </dt>
            <dd class="mt-1.5">
              <a
                :href="`mailto:${settings.contact_email}`"
                class="inline-flex min-h-11 items-center break-all text-navy-600 underline decoration-navy-300 underline-offset-4 transition-colors hover:text-navy-950 hover:decoration-navy-950"
              >
                {{ settings.contact_email }}
              </a>
            </dd>
          </div>

          <div
            v-if="settings.contact_phone"
            class="flex min-w-0 flex-col rounded-card border border-navy-200/80 bg-white p-6 sm:p-7"
          >
            <dt>
              <span aria-hidden="true" :class="LINGKARAN">
                <UiIcon name="phone" class="size-5" />
              </span>
              <span class="mt-6 block text-lg font-semibold text-navy-950">
                Telepon / WhatsApp
              </span>
            </dt>
            <dd class="mt-1.5 flex min-h-11 items-center break-words text-navy-600">
              <a
                v-if="telHref"
                :href="telHref"
                class="inline-flex min-h-11 items-center underline decoration-navy-300 underline-offset-4 transition-colors hover:text-navy-950 hover:decoration-navy-950"
              >
                {{ settings.contact_phone }}
              </a>
              <span v-else>{{ settings.contact_phone }}</span>
            </dd>
          </div>
        </dl>
      </section>

      <section v-if="sosialAktif.length > 0" aria-labelledby="judul-sosial">
        <SiteSectionHeading
          id="judul-sosial"
          title="Media Sosial"
          description="Ikuti kabar dan dokumentasi kegiatan Rohkris."
        />
        <ul class="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <li v-for="item in sosialAktif" :key="item.key">
            <a
              :href="item.href"
              target="_blank"
              rel="noopener noreferrer"
              class="card-interactive group flex h-full min-h-[9.5rem] flex-col justify-between rounded-card border border-navy-200/80 bg-white p-5"
            >
              <span class="flex items-start justify-between gap-3">
                <UiIcon :name="item.icon" class="size-10 text-navy-950" :stroke-width="1.4" />
                <span
                  aria-hidden="true"
                  class="grid size-9 place-items-center rounded-full bg-white text-navy-950 ring-1 ring-inset ring-navy-200 transition-colors duration-200 group-hover:bg-navy-100"
                >
                  <UiIcon name="arrow-up-right" class="size-4" />
                </span>
              </span>
              <span class="mt-6 block">
                <span class="block text-lg font-medium leading-tight text-navy-950">
                  {{ item.label }}
                </span>
                <span aria-hidden="true" class="mt-1 block text-[0.8rem] text-navy-500">
                  Buka di tab baru
                </span>
              </span>
              <span class="sr-only"> (membuka tab baru)</span>
            </a>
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

      <section v-if="!failed && !adaKontak && sosialAktif.length === 0" aria-labelledby="judul-kontak-kosong">
        <h2 id="judul-kontak-kosong" class="sr-only">
          Kanal kontak
        </h2>
        <UiEmptyState
          icon="mail"
          title="Informasi kontak belum tersedia"
          description="Pengurus dapat menambahkan email, nomor telepon, dan tautan media sosial melalui panel admin pada menu Pengaturan."
        />
      </section>

      <section
        v-if="settings.school_info"
        aria-labelledby="judul-sekolah"
        class="flex flex-col gap-5 rounded-bar border border-navy-200/80 bg-white p-6 sm:flex-row sm:items-start sm:p-8"
      >
        <span aria-hidden="true" :class="LINGKARAN">
          <UiIcon name="map-pin" class="size-5" />
        </span>
        <div class="min-w-0">
          <h2 id="judul-sekolah" class="text-lg font-semibold text-navy-950">
            Sekolah
          </h2>
          <p class="mt-2 whitespace-pre-line leading-relaxed text-navy-600">
            {{ settings.school_info }}
          </p>
        </div>
      </section>
    </div>
  </div>
</template>
