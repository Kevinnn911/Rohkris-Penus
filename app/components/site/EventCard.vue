<!-- File: app/components/site/EventCard.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { EventWithForm } from "#shared/types/db";

const props = defineProps<{
  event: EventWithForm;
  nowIso?: string;
}>();

const waktu = computed(() => formatRentangKegiatan(props.event.start_at, props.event.end_at));
const statusPendaftaran = computed(() =>
  getRegistrationLabel(
    getRegistrationState(props.event, props.nowIso ? new Date(props.nowIso) : undefined),
  ),
);
const kategoriIcon = computed(() => getCategoryInfo(props.event.category).icon);
</script>

<template>
  <article class="card-interactive group relative flex h-full flex-col rounded-card border border-navy-200/80 bg-white p-2.5">
    <div class="relative aspect-[4/3] overflow-hidden rounded-inner bg-navy-100">
      <img
        v-if="props.event.cover_image_url"
        :src="props.event.cover_image_url"
        :alt="`Poster kegiatan ${props.event.title}`"
        loading="lazy"
        decoding="async"
        class="absolute inset-0 size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      >
      <div v-else class="flex h-full flex-col items-center justify-center gap-3 bg-mist">
        <UiIcon
          :name="kategoriIcon"
          class="size-14 text-navy-950/80"
          :stroke-width="1.2"
        />
        <span class="text-xs text-navy-600">Poster belum tersedia</span>
      </div>
      <span class="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-navy-950 shadow-sm">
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
