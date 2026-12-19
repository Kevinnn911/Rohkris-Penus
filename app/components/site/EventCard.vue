<!-- File: app/components/site/EventCard.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { EventWithForm } from "#shared/types/db";

const props = withDefaults(
  defineProps<{
    event: EventWithForm;
    nowIso?: string;
    layout?: "vertical" | "horizontal";
  }>(),
  {
    nowIso: undefined,
    layout: "vertical",
  },
);

const isHorizontal = computed(() => props.layout === "horizontal");
const waktu = computed(() => formatRentangKegiatan(props.event.start_at, props.event.end_at));
const statusPendaftaran = computed(() =>
  getRegistrationLabel(
    getRegistrationState(props.event, props.nowIso ? new Date(props.nowIso) : undefined),
  ),
);
const kategoriIcon = computed(() => getCategoryInfo(props.event.category).icon);
</script>

<template>
  <!-- Tata letak horizontal penuh (gambar di kiri, informasi & CTA di kanan) untuk 1 kegiatan tunggal -->
  <article
    v-if="isHorizontal"
    class="card-interactive group relative grid gap-2 rounded-panel border border-navy-200/80 bg-white p-2.5 md:grid-cols-12 md:gap-4"
  >
    <div class="relative aspect-[4/3] overflow-hidden rounded-panel-inner bg-navy-100 md:col-span-6 md:aspect-auto md:min-h-[22rem] lg:col-span-7 lg:min-h-[25rem]">
      <SiteCoverImage
        v-if="props.event.cover_image_url"
        :src="props.event.cover_image_url"
        :alt="`Poster kegiatan ${props.event.title}`"
        :layout="props.event.cover_image_layout"
        hover-scale
        class="absolute inset-0"
      />
      <div v-else class="flex h-full flex-col items-center justify-center gap-3 bg-mist">
        <UiIcon
          :name="kategoriIcon"
          class="size-16 text-navy-950/80"
          :stroke-width="1.2"
        />
        <span class="text-xs text-navy-600">Poster belum tersedia</span>
      </div>
      <span class="absolute left-4 top-4 z-10 max-w-[calc(100%-2rem)] truncate rounded-full bg-white/95 px-3.5 py-1 text-xs font-medium text-navy-950 shadow-sm">
        {{ props.event.category }}
      </span>
    </div>

    <div class="flex flex-col px-4 pb-4 pt-4 sm:px-6 sm:pb-6 md:col-span-6 md:py-7 md:pl-3 md:pr-6 lg:col-span-5 lg:py-8 lg:pl-4 lg:pr-8">
      <p
        v-if="props.event.is_featured"
        class="text-xs font-medium tracking-wide text-navy-500 uppercase"
      >
        Kegiatan Unggulan
      </p>

      <h3
        :class="
          cn(
            'text-2xl font-bold leading-[1.15] tracking-heading text-navy-950 text-balance [overflow-wrap:anywhere] sm:text-3xl',
            props.event.is_featured && 'mt-2.5',
          )
        "
      >
        <NuxtLink
          :to="`/kegiatan/${props.event.slug}`"
          class="after:absolute after:inset-0 after:rounded-panel"
        >
          {{ props.event.title }}
        </NuxtLink>
      </h3>

      <dl class="mt-4 space-y-2 text-sm text-navy-600">
        <div class="flex items-start gap-2.5">
          <dt class="sr-only">Waktu</dt>
          <UiIcon name="calendar" class="mt-0.5 size-4 shrink-0 text-navy-500" />
          <dd class="min-w-0 [overflow-wrap:anywhere]">{{ waktu ?? "Tanggal akan diumumkan" }}</dd>
        </div>
        <div v-if="props.event.location" class="flex items-start gap-2.5">
          <dt class="sr-only">Lokasi</dt>
          <UiIcon name="map-pin" class="mt-0.5 size-4 shrink-0 text-navy-500" />
          <dd class="min-w-0 [overflow-wrap:anywhere]">{{ props.event.location }}</dd>
        </div>
      </dl>

      <p
        v-if="props.event.summary"
        class="mt-4 line-clamp-4 text-sm leading-relaxed text-navy-600 sm:text-base"
      >
        {{ props.event.summary }}
      </p>

      <div aria-hidden="true" class="min-h-6 flex-1" />

      <div class="flex flex-wrap items-center justify-between gap-4">
        <span class="inline-flex min-h-11 items-center gap-3 rounded-full bg-navy-950 py-1.5 pl-5 pr-1.5 text-sm font-medium text-white transition-colors group-hover:bg-navy-800">
          Lihat detail kegiatan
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
        <UiBadge :tone="statusPendaftaran.tone" size="sm">
          {{ statusPendaftaran.text }}
        </UiBadge>
      </div>
    </div>
  </article>

  <!-- Tata letak kartu vertikal standar untuk grid multi-kegiatan -->
  <article
    v-else
    class="card-interactive group relative flex h-full flex-col rounded-card border border-navy-200/80 bg-white p-2.5"
  >
    <div class="relative aspect-[4/3] overflow-hidden rounded-inner bg-navy-100">
      <SiteCoverImage
        v-if="props.event.cover_image_url"
        :src="props.event.cover_image_url"
        :alt="`Poster kegiatan ${props.event.title}`"
        :layout="props.event.cover_image_layout"
        hover-scale
        class="absolute inset-0"
      />
      <div v-else class="flex h-full flex-col items-center justify-center gap-3 bg-mist">
        <UiIcon
          :name="kategoriIcon"
          class="size-14 text-navy-950/80"
          :stroke-width="1.2"
        />
        <span class="text-xs text-navy-600">Poster belum tersedia</span>
      </div>
      <span class="absolute left-3 top-3 z-10 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-navy-950 shadow-sm">
        {{ props.event.category }}
      </span>
    </div>

    <div class="flex flex-1 flex-col px-3 pb-3 pt-4">
      <h3 class="text-lg font-semibold leading-snug tracking-heading text-navy-950 [overflow-wrap:anywhere]">
        <NuxtLink
          :to="`/kegiatan/${props.event.slug}`"
          class="after:absolute after:inset-0 after:rounded-card"
        >
          {{ props.event.title }}
        </NuxtLink>
      </h3>

      <dl class="mt-3 space-y-1.5 text-sm text-navy-500">
        <div class="flex items-start gap-2">
          <dt class="sr-only">Waktu</dt>
          <UiIcon name="calendar" class="mt-0.5 size-4 shrink-0" />
          <dd class="min-w-0 [overflow-wrap:anywhere]">{{ waktu ?? "Tanggal akan diumumkan" }}</dd>
        </div>
        <div v-if="props.event.location" class="flex items-start gap-2">
          <dt class="sr-only">Lokasi</dt>
          <UiIcon name="map-pin" class="mt-0.5 size-4 shrink-0" />
          <dd class="min-w-0 [overflow-wrap:anywhere]">{{ props.event.location }}</dd>
        </div>
      </dl>

      <p v-if="props.event.summary" class="mt-3 line-clamp-2 text-sm leading-relaxed text-navy-600">
        {{ props.event.summary }}
      </p>

      <div aria-hidden="true" class="min-h-5 flex-1" />

      <div class="flex items-center justify-between gap-3">
        <UiBadge :tone="statusPendaftaran.tone">
          {{ statusPendaftaran.text }}
        </UiBadge>
        <span class="grid size-10 shrink-0 place-items-center rounded-full bg-navy-100 text-navy-950 transition-colors duration-200 group-hover:bg-navy-200">
          <UiIcon
            name="arrow-right"
            class="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
          />
          <span class="sr-only">Lihat detail</span>
        </span>
      </div>
    </div>
  </article>
</template>
