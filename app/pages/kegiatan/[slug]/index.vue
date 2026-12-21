<!-- File: app/pages/kegiatan/[slug]/index.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";

import type { EventWithForm, MediaItemRow } from "#shared/types/db";
import type { UiIconName } from "#shared/types/ui";
import { shouldCollapseParticipantRules } from "#shared/utils/participant-rules";
import type { RegistrationCta, RegistrationLabel, RegistrationState } from "#shared/utils/status";
import { buildEventJsonLd, serializeJsonLd } from "#shared/utils/structured-data";
import { toAbsoluteUrl } from "#shared/utils/url";

type PublicEventDetailResponse = {
  event: EventWithForm;
  nowIso?: string;
  descriptionHtml: string;
  plainDescription: string;
  media: MediaItemRow[];
  related: EventWithForm[];
  registrationState: RegistrationState;
  registrationLabel: RegistrationLabel;
  registrationCta: RegistrationCta | null;
};

const MODE_LABEL: Record<string, string> = {
  offline: "Tatap muka",
  online: "Daring",
  hybrid: "Hibrida (tatap muka & daring)",
  tbd: "Akan diumumkan",
};

definePageMeta({
  key: (route) => route.fullPath,
});

const route = useRoute();
const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

const slug = computed(() => String(route.params.slug ?? ""));

const { data, error } = await useAsyncData<PublicEventDetailResponse>(
  () => `public-event-${slug.value}`,
  () =>
    $fetch<PublicEventDetailResponse>(
      `/api/public/events/${encodeURIComponent(slug.value)}`,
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
        ? "Kegiatan tidak ditemukan"
        : "Gagal memuat detail kegiatan. Silakan coba lagi.",
    fatal: true,
  });
}

const detail = computed(() => data.value!);
const event = computed(() => detail.value.event);
const label = computed(() => detail.value.registrationLabel);
const cta = computed(() => detail.value.registrationCta);
const waktu = computed(() => formatRentangKegiatan(event.value.start_at, event.value.end_at));
const kategoriIcon = computed(() => getCategoryInfo(event.value.category).icon);
const ketentuanTerbuka = ref(false);
const isKetentuanPanjang = computed(() =>
  shouldCollapseParticipantRules(event.value.participant_rules),
);
const isKetentuanRingkas = computed(
  () => isKetentuanPanjang.value && !ketentuanTerbuka.value,
);

watch(slug, () => {
  ketentuanTerbuka.value = false;
});

const infoRows = computed(() => {
  const rows: Array<{ label: string; value: string; icon: UiIconName }> = [
    { label: "Waktu", value: waktu.value ?? "Tanggal akan diumumkan", icon: "calendar" },
  ];
  const modeText = MODE_LABEL[event.value.event_mode];
  if (modeText) {
    rows.push({ label: "Format", value: modeText, icon: "globe" });
  }
  if (event.value.location) {
    rows.push({ label: "Tempat", value: event.value.location, icon: "map-pin" });
  }
  if (event.value.cost_info) {
    rows.push({ label: "Biaya", value: event.value.cost_info, icon: "wallet" });
  }
  if (event.value.dress_code) {
    rows.push({ label: "Dress code", value: event.value.dress_code, icon: "shirt" });
  }
  if (event.value.contact_info) {
    rows.push({ label: "Kontak panitia", value: event.value.contact_info, icon: "chat" });
  }
  if (event.value.registration_close_at) {
    const closeText = formatTanggal(event.value.registration_close_at);
    if (closeText) {
      rows.push({ label: "Pendaftaran ditutup", value: closeText, icon: "clock" });
    }
  }
  return rows;
});

useHead(() => {
  const ev = event.value;
  const desc = detail.value.plainDescription;
  const canonicalUrl = `${siteUrl}/kegiatan/${encodeURIComponent(ev.slug)}`;
  const absoluteCover = toAbsoluteUrl(siteUrl, ev.cover_image_url);
  const metaTags = [
    { key: "description", name: "description", content: desc },
    { key: "og:title", property: "og:title", content: ev.title },
    { key: "og:description", property: "og:description", content: desc },
    { key: "og:type", property: "og:type", content: "article" },
    { key: "og:url", property: "og:url", content: canonicalUrl },
    { key: "twitter:title", name: "twitter:title", content: ev.title },
    { key: "twitter:description", name: "twitter:description", content: desc },
    ...(absoluteCover
      ? [
          { key: "og:image", property: "og:image", content: absoluteCover },
          { key: "twitter:image", name: "twitter:image", content: absoluteCover },
        ]
      : []),
  ];

  const jsonLd = buildEventJsonLd({
    event: ev,
    siteUrl,
    description: desc,
    imageUrl: absoluteCover,
  });

  return {
    title: ev.title,
    meta: metaTags,
    link: [{ key: "canonical", rel: "canonical", href: canonicalUrl }],
    script: [
      {
        key: "event-json-ld",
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
      :eyebrow="event.is_featured ? `${event.category} - Kegiatan Unggulan` : event.category"
      :title="event.title"
      :description="event.summary ?? undefined"
      class="[&_section>div]:pb-24 sm:[&_section>div]:pb-32"
    >
      <p class="text-sm text-navy-600">
        <UiBadge :tone="label.tone" size="sm">
          {{ label.text }}
        </UiBadge>
      </p>
    </SitePageHeader>

    <div class="mx-auto max-w-6xl px-4 sm:px-8">
      <!-- Poster lebar -->
      <div class="relative z-10 -mt-16 rounded-panel bg-white p-2.5 shadow-float sm:-mt-24">
        <div class="relative aspect-[16/9] overflow-hidden rounded-panel-inner bg-navy-100">
          <SiteCoverImage
            v-if="event.cover_image_url"
            :src="event.cover_image_url"
            :alt="`Poster kegiatan ${event.title}`"
            :layout="event.cover_image_layout"
            loading="eager"
            class="absolute inset-0"
          />
          <div v-else class="flex h-full flex-col items-center justify-center gap-4 bg-mist text-navy-950">
            <UiIcon :name="kategoriIcon" class="size-16 sm:size-20" :stroke-width="1.2" />
            <p class="text-sm text-navy-600">Poster kegiatan belum tersedia</p>
          </div>
        </div>
      </div>

      <div class="mt-12 grid gap-10 sm:mt-16 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-14">
        <!-- Kolom utama -->
        <div class="min-w-0 space-y-14">
          <section aria-labelledby="judul-deskripsi">
            <h2
              id="judul-deskripsi"
              class="text-2xl font-bold tracking-heading text-navy-950 sm:text-3xl"
            >
              Tentang Kegiatan
            </h2>
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div v-if="detail.descriptionHtml" class="prose-rohkris mt-5 text-navy-800" v-html="detail.descriptionHtml" />
            <p v-else class="mt-5 text-navy-600">
              Deskripsi lengkap kegiatan ini belum tersedia.
            </p>
          </section>

          <!-- Ketentuan peserta -->
          <section
            v-if="event.participant_rules"
            aria-labelledby="judul-ketentuan"
            class="flex gap-4 rounded-card border border-navy-200/80 bg-white p-5 sm:p-6"
          >
            <span
              aria-hidden="true"
              class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80"
            >
              <UiIcon name="users" class="size-5" />
            </span>
            <div class="min-w-0 flex-1">
              <h2 id="judul-ketentuan" class="text-lg font-semibold text-navy-950">
                Ketentuan peserta
              </h2>
              <div class="relative mt-1.5">
                <p
                  id="isi-ketentuan-peserta"
                  :class="
                    cn(
                      'whitespace-pre-line break-words text-sm leading-relaxed text-navy-600',
                      isKetentuanRingkas && 'max-h-[11rem] overflow-hidden',
                    )
                  "
                >
                  {{ event.participant_rules }}
                </p>
                <div
                  v-if="isKetentuanRingkas"
                  aria-hidden="true"
                  class="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white via-white/85 to-transparent"
                />
              </div>
              <button
                v-if="isKetentuanPanjang"
                type="button"
                :aria-expanded="ketentuanTerbuka"
                aria-controls="isi-ketentuan-peserta"
                class="mt-2.5 inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-sm font-semibold text-navy-950 underline-offset-4 hover:underline"
                @click="ketentuanTerbuka = !ketentuanTerbuka"
              >
                <span>{{ ketentuanTerbuka ? "Tampilkan lebih ringkas" : "Lihat selengkapnya" }}</span>
                <UiIcon
                  name="chevron-down"
                  :class="
                    cn(
                      'size-4 text-navy-600 transition-transform duration-200 ease-out',
                      ketentuanTerbuka && 'rotate-180',
                    )
                  "
                />
              </button>
            </div>
          </section>

          <!-- Dokumentasi terkait -->
          <section v-if="detail.media.length > 0" aria-labelledby="judul-dokumentasi">
            <h2
              id="judul-dokumentasi"
              class="text-2xl font-bold tracking-heading text-navy-950 sm:text-3xl"
            >
              Dokumentasi Kegiatan
            </h2>
            <div class="mt-6">
              <SiteLightbox :items="detail.media" layout="grid" />
            </div>
          </section>
        </div>

        <!-- Sidebar informasi + CTA -->
        <aside class="lg:sticky lg:top-28 lg:self-start">
          <div class="rounded-bar bg-white p-6 shadow-float sm:p-7">
            <div class="flex items-center gap-3">
              <span
                aria-hidden="true"
                class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-100 text-navy-950"
              >
                <UiIcon name="info" class="size-5" />
              </span>
              <h2 class="text-lg font-bold tracking-heading text-navy-950">
                Informasi Kegiatan
              </h2>
            </div>

            <dl class="mt-6">
              <div
                v-for="row in infoRows"
                :key="row.label"
                class="border-t border-navy-100 py-4 first:border-t-0 first:pt-0 last:pb-0"
              >
                <dt class="text-md font-semibold text-navy-950">{{ row.label }}</dt>
                <dd class="mt-1.5 flex items-start gap-2 text-sm leading-relaxed text-navy-600">
                  <span aria-hidden="true" class="mt-0.5 shrink-0 text-navy-500">
                    <UiIcon :name="row.icon" class="size-4" />
                  </span>
                  <span class="min-w-0 whitespace-pre-line break-words">{{ row.value }}</span>
                </dd>
              </div>
            </dl>

            <time
              v-if="event.start_at"
              :datetime="toDateTimeAttr(event.start_at)"
              class="sr-only"
            >
              {{ formatTanggal(event.start_at) }}
            </time>

            <!-- CTA pendaftaran -->
            <div class="mt-7">
              <template v-if="cta && !cta.external">
                <UiButtonLink :href="cta.href" size="lg" class="w-full min-h-14! text-base!">
                  Daftar Sekarang
                  <UiIcon name="arrow-right" class="size-4" />
                </UiButtonLink>
                <p class="mt-2.5 text-center text-xs leading-relaxed text-navy-500">
                  Formulir pendaftaran diisi langsung di situs ini.
                </p>
              </template>
              <template v-else-if="cta">
                <UiExternalButtonLink :href="cta.href" size="lg" class="w-full min-h-14! text-base!">
                  Daftar Sekarang
                  <UiIcon name="arrow-up-right" class="size-4" />
                </UiExternalButtonLink>
                <p class="mt-2.5 text-center text-xs leading-relaxed text-navy-500">
                  Tautan akan terbuka di tab baru menuju formulir pendaftaran.
                </p>
              </template>
              <div
                v-else
                class="rounded-2xl bg-navy-50 px-4 py-4 text-center ring-1 ring-inset ring-navy-100"
              >
                <p class="text-sm font-semibold text-navy-950">{{ label.text }}</p>
                <p v-if="label.hint" class="mt-1 text-xs leading-relaxed text-navy-600">
                  {{ label.hint }}
                </p>
              </div>
            </div>

            <!-- Dokumen pendukung -->
            <div v-if="event.resource_url" class="mt-3">
              <UiExternalButtonLink :href="event.resource_url" variant="secondary" class="w-full">
                <UiIcon name="file" class="size-4" />
                Lihat Dokumen Pendukung
              </UiExternalButtonLink>
            </div>

            <!-- Simpan ke kalender & bagikan -->
            <div v-if="event.status !== 'cancelled'" class="mt-6 border-t border-navy-100 pt-5">
              <SiteEventCalendarShare
                :title="event.title"
                :slug="event.slug"
                :start-at="event.start_at"
                :end-at="event.end_at"
                :location="event.location"
                :description="detail.plainDescription"
                :share-url="`${siteUrl}/kegiatan/${encodeURIComponent(event.slug)}`"
              />
            </div>

            <div class="mt-6 border-t border-navy-100 pt-4">
              <NuxtLink
                to="/kegiatan"
                class="pressable group inline-flex min-h-11 items-center gap-2 text-sm font-medium text-navy-700 hover:text-navy-950"
              >
                <UiIcon
                  name="arrow-left"
                  class="size-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                />
                Kembali ke daftar kegiatan
              </NuxtLink>
            </div>
          </div>
        </aside>
      </div>
    </div>

    <!-- Kegiatan terkait -->
    <section
      v-if="detail.related.length > 0"
      aria-labelledby="judul-terkait"
      class="mx-auto max-w-6xl px-4 pb-8 pt-20 sm:px-8 sm:pt-24"
    >
      <SiteSectionHeading
        id="judul-terkait"
        :title="`Kegiatan Lain Kategori ${event.category}`"
        description="Agenda serupa yang mungkin kamu minati"
      />
      <div class="mt-9">
        <SiteEventCardGrid :events="detail.related" :now-iso="detail.nowIso" />
      </div>
    </section>
  </article>
</template>
