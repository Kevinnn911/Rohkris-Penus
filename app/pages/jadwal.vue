<!-- File: app/pages/jadwal.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { EventWithForm } from "#shared/types/db";

type PublicJadwalResponse = {
  configured: boolean;
  failed: boolean;
  nowIso?: string;
  events: EventWithForm[];
};

const PAGE_DESCRIPTION =
  "Jadwal kegiatan Rohani Kristen SMK PLUS PELITA NUSANTARA yang akan datang, diurutkan dari tanggal terdekat.";

const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

useHead({
  title: "Jadwal",
  meta: [
    { key: "description", name: "description", content: PAGE_DESCRIPTION },
    { key: "og:title", property: "og:title", content: "Jadwal \u2014 Rohkris SMK Penus" },
    { key: "og:description", property: "og:description", content: PAGE_DESCRIPTION },
    { key: "og:url", property: "og:url", content: `${siteUrl}/jadwal` },
    { key: "twitter:title", name: "twitter:title", content: "Jadwal \u2014 Rohkris SMK Penus" },
    { key: "twitter:description", name: "twitter:description", content: PAGE_DESCRIPTION },
  ],
  link: [{ key: "canonical", rel: "canonical", href: `${siteUrl}/jadwal` }],
});

function isValidDateString(value: string | null | undefined): value is string {
  if (!value) return false;
  return !Number.isNaN(new Date(value).getTime());
}

function bagianTanggal(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return {
      hari: "-",
      bulanPendek: "-",
      hariPendek: "-",
      bulanTahun: "Belum Dijadwalkan",
    };
  }
  const fmt = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("id-ID", { timeZone: TIMEZONE, ...options }).format(date);
  return {
    hari: fmt({ day: "numeric" }),
    bulanPendek: fmt({ month: "short" }),
    hariPendek: fmt({ weekday: "short" }),
    bulanTahun: fmt({ month: "long", year: "numeric" }),
  };
}

const { data, error, refresh } = await useAsyncData<PublicJadwalResponse>(
  "public-jadwal",
  () => $fetch<PublicJadwalResponse>("/api/public/jadwal"),
  {
    default: () => ({ configured: true, failed: false, nowIso: undefined, events: [] }),
  },
);

const failed = computed(() => Boolean(error.value) || (data.value?.failed ?? false));
const nowDate = computed(() => (data.value?.nowIso ? new Date(data.value.nowIso) : undefined));
const agenda = computed(() =>
  (data.value?.events ?? []).filter((event) => event.status !== "cancelled"),
);
const denganTanggal = computed(() => agenda.value.filter((event) => isValidDateString(event.start_at)));
const tanpaTanggal = computed(() => agenda.value.filter((event) => !isValidDateString(event.start_at)));

const perBulan = computed(() => {
  const groups: Array<{ bulan: string; items: EventWithForm[] }> = [];
  for (const event of denganTanggal.value) {
    const bulan = bagianTanggal(event.start_at as string).bulanTahun;
    const terakhir = groups[groups.length - 1];
    if (terakhir && terakhir.bulan === bulan) {
      terakhir.items.push(event);
    } else {
      groups.push({ bulan, items: [event] });
    }
  }
  return groups;
});

const idTerdekat = computed(() => denganTanggal.value[0]?.id);
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Jadwal"
      title="Jadwal Kegiatan"
      description="Agenda Rohkris yang akan datang, diurutkan dari tanggal terdekat."
    />

    <div class="mx-auto max-w-4xl px-4 pb-8 pt-14 sm:px-8 sm:pt-20">
      <UiErrorState v-if="failed">
        <template #action>
          <UiButton variant="secondary" @click="refresh()">
            Coba lagi
          </UiButton>
        </template>
      </UiErrorState>
      <UiEmptyState
        v-else-if="agenda.length === 0"
        icon="calendar"
        title="Belum ada agenda terjadwal"
        description="Jadwal kegiatan berikutnya akan muncul di sini setelah pengurus menambahkannya."
      >
        <template #action>
          <UiButtonLink href="/kegiatan" variant="secondary">
            Lihat semua kegiatan
          </UiButtonLink>
        </template>
      </UiEmptyState>

      <div v-else class="space-y-16">
        <ol v-if="perBulan.length > 0" class="space-y-12">
          <li v-for="grup in perBulan" :key="grup.bulan">
            <div class="flex items-center gap-4">
              <h2 class="text-xl font-bold tracking-heading text-navy-950 sm:text-2xl">
                <span class="capitalize">{{ grup.bulan }}</span>
              </h2>
              <span aria-hidden="true" class="h-px flex-1 bg-navy-200" />
              <span class="shrink-0 text-sm font-medium text-navy-500">
                {{ grup.items.length }} agenda
              </span>
            </div>

            <ol class="relative mt-6 space-y-4">
              <li
                v-for="(event, idx) in grup.items"
                :key="event.id"
                class="animate-fade-up"
                :style="{ animationDelay: `${Math.min(idx, 8) * 40}ms` }"
              >
                <NuxtLink
                  :to="`/kegiatan/${event.slug}`"
                  :class="
                    cn(
                      'card-interactive group flex items-stretch gap-4 rounded-card border bg-white p-2.5 pr-4 sm:gap-6 sm:pr-6',
                      event.id === idTerdekat
                        ? 'border-navy-950/80 shadow-soft hover:border-navy-950/80!'
                        : 'border-navy-200/80',
                    )
                  "
                >
                  <!-- Blok tanggal -->
                  <div
                    aria-hidden="true"
                    :class="
                      cn(
                        'flex w-[4.75rem] shrink-0 flex-col items-center justify-center rounded-inner py-3 text-navy-950 sm:w-24',
                        event.id === idTerdekat ? 'bg-gold-300' : 'bg-navy-100',
                      )
                    "
                  >
                    <span class="text-xs font-medium capitalize">
                      {{ bagianTanggal(event.start_at as string).hariPendek }}
                    </span>
                    <span class="text-3xl font-bold leading-none tracking-display sm:text-4xl">
                      {{ bagianTanggal(event.start_at as string).hari }}
                    </span>
                    <span class="mt-1 text-xs font-medium uppercase">
                      {{ bagianTanggal(event.start_at as string).bulanPendek }}
                    </span>
                  </div>

                  <div class="min-w-0 flex-1 py-2">
                    <p v-if="event.id === idTerdekat" class="mb-1 text-xs font-medium text-navy-600">
                      Paling dekat
                    </p>
                    <h3 class="text-lg font-semibold leading-snug tracking-heading text-navy-950 [overflow-wrap:anywhere]">
                      {{ event.title }}
                    </h3>

                    <div class="mt-2 space-y-1 text-sm text-navy-600">
                      <p class="flex items-start gap-2">
                        <UiIcon name="clock" class="mt-0.5 size-4 shrink-0 text-navy-500" />
                        <time :datetime="toDateTimeAttr(event.start_at)">
                          {{ formatTanggal(event.start_at) }}
                          <template v-if="formatJam(event.start_at)">
                            &bull; {{ formatJam(event.start_at) }}
                          </template>
                        </time>
                      </p>
                      <p v-if="event.location" class="flex items-start gap-2">
                        <UiIcon name="map-pin" class="mt-0.5 size-4 shrink-0 text-navy-500" />
                        <span class="min-w-0 [overflow-wrap:anywhere]">{{ event.location }}</span>
                      </p>
                    </div>

                    <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <UiBadge tone="gold">{{ event.category }}</UiBadge>
                      <span aria-hidden="true" class="h-3 w-px bg-navy-200" />
                      <UiBadge :tone="getRegistrationLabel(getRegistrationState(event, nowDate)).tone">
                        {{ getRegistrationLabel(getRegistrationState(event, nowDate)).text }}
                      </UiBadge>
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    class="hidden size-11 shrink-0 place-items-center self-center rounded-full bg-navy-100 text-navy-950 transition-colors duration-200 group-hover:bg-navy-200 sm:grid"
                  >
                    <UiIcon
                      name="arrow-right"
                      class="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                    />
                  </span>
                </NuxtLink>
              </li>
            </ol>
          </li>
        </ol>

        <!-- Event tanpa tanggal -->
        <section v-if="tanpaTanggal.length > 0" aria-labelledby="judul-belum-dijadwalkan">
          <h2
            id="judul-belum-dijadwalkan"
            class="text-xl font-bold tracking-heading text-navy-950 sm:text-2xl"
          >
            Belum Dijadwalkan
          </h2>
          <p class="mt-1.5 text-sm text-navy-600">
            Kegiatan berikut sudah direncanakan, tetapi tanggalnya belum ditentukan.
          </p>
          <ul class="mt-6 grid gap-4 sm:grid-cols-2">
            <li
              v-for="(event, idx) in tanpaTanggal"
              :key="event.id"
              class="animate-fade-up"
              :style="{ animationDelay: `${Math.min(idx, 8) * 40}ms` }"
            >
              <NuxtLink
                :to="`/kegiatan/${event.slug}`"
                class="card-interactive flex h-full items-start gap-4 rounded-card border border-dashed border-navy-300 bg-white/60 p-5"
              >
                <span
                  aria-hidden="true"
                  class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-100 text-navy-950"
                >
                  <UiIcon name="calendar" class="size-5" />
                </span>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <UiBadge tone="gold">{{ event.category }}</UiBadge>
                    <span aria-hidden="true" class="h-3 w-px bg-navy-200" />
                    <UiBadge tone="neutral">Tanggal akan diumumkan</UiBadge>
                  </div>
                  <h3 class="mt-2.5 font-semibold tracking-heading text-navy-950 [overflow-wrap:anywhere]">
                    {{ event.title }}
                  </h3>
                </div>
              </NuxtLink>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>
