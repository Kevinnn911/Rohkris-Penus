<!-- File: app/pages/index.vue -->
<script setup lang="ts">
import { computed, ref } from "vue";

import {
  EVENT_CATEGORIES,
  type AnnouncementRow,
  type EventWithForm,
  type MediaItemRow,
  type NewsPostRow,
  type SiteSettings,
} from "#shared/types/db";

type PublicHomeResponse = {
  configured: boolean;
  failed: boolean;
  nowIso?: string;
  aboutPlainExcerpt?: string | null;
  featured: EventWithForm[];
  upcoming: EventWithForm[];
  media: MediaItemRow[];
  news: NewsPostRow[];
  announcements: AnnouncementRow[];
  settings: SiteSettings;
};

const STATUS_PILIHAN = [
  { value: "semua", label: "Semua status" },
  { value: "mendatang", label: "Mendatang" },
  { value: "pendaftaran", label: "Pendaftaran dibuka" },
  { value: "arsip", label: "Arsip" },
] as const;

const SELECT_KELAS =
  "min-h-11 w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent pr-6 text-md text-navy-700 transition-colors duration-150 hover:text-navy-950";

const { data, error, refresh } = await useAsyncData<PublicHomeResponse>(
  "public-home",
  () => $fetch<PublicHomeResponse>("/api/public/home"),
  {
    default: () => ({
      configured: true,
      failed: false,
      nowIso: undefined,
      aboutPlainExcerpt: null,
      featured: [],
      upcoming: [],
      media: [],
      news: [],
      announcements: [],
      settings: {},
    }),
  },
);

const configured = computed(() => data.value?.configured ?? true);
const gagalMemuat = computed(() => Boolean(error.value) || (data.value?.failed ?? false));
const nowIso = computed(() => data.value?.nowIso);
const featured = computed(() => data.value?.featured ?? []);
const upcoming = computed(() => data.value?.upcoming ?? []);
const media = computed(() => data.value?.media ?? []);
const news = computed(() => data.value?.news ?? []);
const announcements = computed(() => data.value?.announcements ?? []);
const settings = computed(() => data.value?.settings ?? {});
const aboutRingkas = computed(
  () =>
    data.value?.aboutPlainExcerpt ||
    "Rohani Kristen SMK PLUS PELITA NUSANTARA adalah wadah persekutuan siswa Kristen untuk bertumbuh dalam iman, melayani sesama, dan membangun komunitas yang hangat.",
);
const terdekat = computed(() => upcoming.value[0] ?? featured.value[0]);

function kelasBentoBeranda(index: number, total: number): string {
  if (total === 1) return "col-span-2 sm:col-span-4";
  if (total === 2) return "sm:col-span-2";
  if (total === 3) return index === 0 ? "col-span-2 row-span-2" : "sm:col-span-2";
  if (total === 4) return index === 0 ? "col-span-2 row-span-2" : index === 3 ? "col-span-2" : "";
  if (total === 5) return index === 0 ? "col-span-2 row-span-2" : "";
  if (index === 0) return "col-span-2 row-span-2";
  if (index === 3 || index === 4) return "sm:col-span-2";
  if (index === 5) return "col-span-2";
  return "";
}

const selectedKategori = ref("semua");
const selectedStatus = ref("semua");

async function submitPencarian() {
  const query: Record<string, string> = {};
  if (selectedKategori.value !== "semua") {
    query.kategori = selectedKategori.value;
  }
  if (selectedStatus.value !== "semua") {
    query.status = selectedStatus.value;
  }
  await navigateTo({ path: "/kegiatan", query });
}
</script>

<template>
  <div>
    <!-- Hero -->
    <div class="-mt-[5.25rem] sm:-mt-24">
      <section
        aria-labelledby="judul-hero"
        class="relative isolate w-full overflow-hidden bg-ivory-100 pb-36 pt-32 sm:pb-44 sm:pt-40"
      >
        <SiteHeroBackdrop />

        <div class="relative mx-auto max-w-4xl px-5 text-center">
          <h1
            id="judul-hero"
            class="animate-fade-up text-[3.1rem] font-bold leading-[0.98] tracking-display text-navy-950 text-balance sm:text-7xl lg:text-[6.5rem]"
          >
            Bertumbuh dalam Iman
          </h1>
          <p
            class="mx-auto mt-6 max-w-xl animate-fade-up text-lg text-navy-600 text-pretty sm:text-xl"
            style="animation-delay: 60ms"
          >
            {{ settings.site_tagline ?? "Bersama dalam kasih, pujian, dan pelayanan." }}
          </p>

          <div
            class="mt-10 flex animate-fade-up flex-wrap justify-center gap-3"
            style="animation-delay: 120ms"
          >
            <UiButtonLink href="/kegiatan" size="lg">
              Lihat kegiatan
            </UiButtonLink>
            <UiButtonLink href="/jadwal" variant="secondary" size="lg">
              Jadwal
            </UiButtonLink>
          </div>

          <p
            v-if="terdekat"
            class="mt-5 flex animate-fade-up justify-center"
            style="animation-delay: 120ms"
          >
            <NuxtLink
              :to="`/kegiatan/${terdekat.slug}`"
              class="group inline-flex min-h-11 min-w-0 max-w-full items-center gap-1.5 text-sm text-navy-600 transition-colors duration-150 hover:text-navy-950"
            >
              <span class="shrink-0">Terdekat:</span>
              <span class="min-w-0 truncate font-medium text-navy-950">{{ terdekat.title }}</span>
              <span class="shrink-0">
                &middot; {{ formatTanggalSingkat(terdekat.start_at) ?? "Segera diumumkan" }}
              </span>
              <UiIcon
                name="chevron-right"
                class="size-4 shrink-0 transition-[translate] duration-200 ease-out group-hover:translate-x-0.5"
              />
            </NuxtLink>
          </p>
        </div>
      </section>
    </div>

    <!-- Bar pencarian (melayang di tepi bawah hero) -->
    <div class="relative z-10 mx-auto -mt-28 max-w-5xl px-4 sm:-mt-32 sm:px-6">
      <form
        action="/kegiatan"
        method="get"
        role="search"
        aria-label="Cari kegiatan"
        class="grid gap-1 rounded-bar bg-white p-3 shadow-float sm:p-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-center md:gap-0 md:rounded-panel"
        @submit.prevent="submitPencarian"
      >
        <div class="px-4 py-2.5 md:px-7">
          <label for="cari-kategori" class="block text-sm font-semibold text-navy-950">
            Kategori
          </label>
          <div class="relative flex items-center gap-2 text-navy-500">
            <UiIcon name="tag" class="size-4 shrink-0" />
            <select
              id="cari-kategori"
              v-model="selectedKategori"
              name="kategori"
              :class="SELECT_KELAS"
            >
              <option value="semua">Semua kategori</option>
              <option v-for="kategori in EVENT_CATEGORIES" :key="kategori" :value="kategori">
                {{ kategori }}
              </option>
            </select>
            <UiIcon
              name="chevron-right"
              class="pointer-events-none absolute right-0 size-4 rotate-90 text-navy-400"
            />
          </div>
        </div>

        <div class="px-4 py-2.5 md:border-l md:border-navy-200 md:px-7">
          <label for="cari-status" class="block text-sm font-semibold text-navy-950">
            Status
          </label>
          <div class="relative flex items-center gap-2 text-navy-500">
            <UiIcon name="filter" class="size-4 shrink-0" />
            <select
              id="cari-status"
              v-model="selectedStatus"
              name="status"
              :class="SELECT_KELAS"
            >
              <option v-for="item in STATUS_PILIHAN" :key="item.value" :value="item.value">
                {{ item.label }}
              </option>
            </select>
            <UiIcon
              name="chevron-right"
              class="pointer-events-none absolute right-0 size-4 rotate-90 text-navy-400"
            />
          </div>
        </div>

        <div class="px-4 py-2.5 md:border-l md:border-navy-200 md:px-7">
          <p class="text-sm font-semibold text-navy-950">Jadwal</p>
          <NuxtLink
            to="/jadwal"
            class="group flex min-h-11 items-center gap-2 text-md text-navy-700 transition-colors duration-150 hover:text-navy-950"
          >
            <UiIcon name="calendar" class="size-4 shrink-0 text-navy-500" />
            Lihat kalender
            <UiIcon
              name="chevron-right"
              class="ml-auto size-4 shrink-0 text-navy-400 transition-[translate] duration-200 ease-out group-hover:translate-x-0.5"
            />
          </NuxtLink>
        </div>

        <div class="px-2 pb-2 pt-1 md:p-0 md:pl-4">
          <button
            type="submit"
            class="pressable flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-navy-950 font-medium text-white shadow-button hover:bg-navy-800 md:size-[4.5rem] md:min-h-0"
          >
            <UiIcon name="search" class="size-6" />
            <span class="md:sr-only">Cari kegiatan</span>
          </button>
        </div>
      </form>
    </div>

    <div class="mx-auto max-w-7xl space-y-24 px-4 pt-20 sm:px-8 sm:pt-24">
      <UiSetupNotice v-if="!configured" />

      <!-- Pengumuman aktif -->
      <section v-if="announcements.length > 0" aria-labelledby="judul-pengumuman">
        <h2 id="judul-pengumuman" class="sr-only">
          Pengumuman
        </h2>
        <ul class="grid gap-4 md:grid-cols-2">
          <li
            v-for="item in announcements"
            :key="item.id"
            class="flex gap-4 rounded-card border border-navy-200/80 bg-white p-5"
          >
            <span class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80">
              <UiIcon name="megaphone" class="size-5" />
            </span>
            <div class="min-w-0">
              <p class="text-xs font-medium text-navy-500">Pengumuman</p>
              <h3 class="mt-0.5 font-semibold text-navy-950 [overflow-wrap:anywhere]">
                {{ item.title }}
              </h3>
              <p v-if="item.body" class="mt-1.5 text-sm leading-relaxed text-navy-600 [overflow-wrap:anywhere]">
                {{ item.body }}
              </p>
            </div>
          </li>
        </ul>
      </section>

      <!-- Pilih kategori -->
      <SiteKategoriFleksibel judul-id="judul-kategori">
        <template #heading>
          <SiteSectionHeading
            id="judul-kategori"
            title="Pilih Kategori"
            description="Temukan kegiatan yang paling cocok untukmu"
          />
        </template>
      </SiteKategoriFleksibel>

      <UiErrorState v-if="gagalMemuat">
        <template #action>
          <UiButton variant="secondary" @click="refresh()">
            Coba lagi
          </UiButton>
        </template>
      </UiErrorState>

      <!-- Kegiatan unggulan -->
      <section v-if="featured.length > 0" aria-labelledby="judul-unggulan">
        <SiteSectionHeading
          id="judul-unggulan"
          title="Kegiatan Unggulan"
          description="Yang sedang menjadi sorotan Rohkris"
        />
        <div v-if="featured.length === 1" class="relative mt-9 animate-fade-up">
          <SiteEventCard :event="featured[0]!" :now-iso="nowIso" layout="horizontal" />
        </div>
        <div v-else class="mt-9 grid gap-5 sm:grid-cols-2">
          <div
            v-for="(event, idx) in featured"
            :key="event.id"
            class="relative animate-fade-up"
            :style="{ animationDelay: `${Math.min(idx, 6) * 45}ms` }"
          >
            <SiteEventCard :event="event" :now-iso="nowIso" />
          </div>
        </div>
      </section>

      <!-- Kegiatan mendatang -->
      <section v-if="!gagalMemuat || upcoming.length > 0" aria-labelledby="judul-mendatang">
        <SiteSectionHeading
          id="judul-mendatang"
          title="Kegiatan Mendatang"
          description="Agenda terdekat yang bisa kamu ikuti"
        >
          <template #action>
            <SiteArrowLink href="/kegiatan">Lihat semua</SiteArrowLink>
          </template>
        </SiteSectionHeading>

        <div class="mt-9">
          <UiEmptyState
            v-if="upcoming.length === 0"
            title="Belum ada kegiatan terjadwal"
            description="Kegiatan Rohkris berikutnya akan tampil di sini segera setelah pengurus menambahkannya."
          >
            <template #action>
              <UiButtonLink href="/dokumentasi" variant="secondary">
                Lihat dokumentasi
              </UiButtonLink>
            </template>
          </UiEmptyState>
          <SiteEventCardGrid v-else :events="upcoming" :now-iso="nowIso" />
        </div>
      </section>
    </div>

    <!-- Tentang singkat -->
    <div class="mt-24 px-3 sm:px-5">
      <section
        aria-labelledby="judul-tentang"
        class="mx-auto max-w-7xl rounded-hero bg-navy-950 px-6 py-14 text-white sm:px-14 sm:py-16"
      >
        <div class="grid items-end gap-10 lg:grid-cols-12">
          <div class="lg:col-span-8">
            <p class="text-sm font-medium text-gold-300">Tentang Kami</p>
            <h2
              id="judul-tentang"
              class="mt-4 text-3xl font-bold leading-[1.1] tracking-heading text-balance sm:text-5xl"
            >
              Satu keluarga yang bertumbuh dan melayani bersama.
            </h2>
            <p class="mt-5 max-w-2xl line-clamp-4 leading-relaxed text-white/75">
              {{ aboutRingkas }}
            </p>
          </div>
          <div class="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            <UiButtonLink href="/tentang" variant="gold" size="lg">
              Kenali kami
            </UiButtonLink>
            <UiButtonLink href="/kontak" variant="glass" size="lg">
              Hubungi pengurus
            </UiButtonLink>
          </div>
        </div>
      </section>
    </div>

    <div
      v-if="media.length > 0 || news.length > 0"
      class="mx-auto max-w-7xl space-y-24 px-4 pb-8 pt-24 sm:px-8"
    >
      <!-- Cuplikan dokumentasi -->
      <section v-if="media.length > 0" aria-labelledby="judul-galeri">
        <SiteSectionHeading
          id="judul-galeri"
          title="Dokumentasi Kegiatan"
          description="Momen kebersamaan yang kami syukuri"
        >
          <template #action>
            <SiteArrowLink href="/dokumentasi">Lihat galeri</SiteArrowLink>
          </template>
        </SiteSectionHeading>
        <ul class="mt-9 grid auto-rows-[10rem] grid-cols-2 gap-3 sm:auto-rows-[13rem] sm:grid-cols-4 sm:gap-4">
          <li
            v-for="(item, index) in media"
            :key="item.id"
            :class="
              cn(
                'relative overflow-hidden rounded-card bg-navy-100',
                kelasBentoBeranda(index, media.length),
              )
            "
          >
            <img
              v-if="item.media_type === 'image'"
              :src="item.media_url"
              :alt="item.alt_text"
              loading="lazy"
              decoding="async"
              class="size-full object-cover"
            >
            <a
              v-else
              :href="item.media_url"
              target="_blank"
              rel="noopener noreferrer"
              class="flex size-full flex-col justify-between bg-white p-4 text-left ring-1 ring-inset ring-navy-200/80 transition-colors hover:bg-navy-50"
            >
              <span class="inline-flex size-9 items-center justify-center rounded-2xl bg-navy-100 text-navy-950">
                <UiIcon :name="item.media_type === 'video' ? 'youtube' : 'file'" class="size-4" />
              </span>
              <span class="line-clamp-2 text-sm font-semibold text-navy-950">
                {{ item.title ?? item.alt_text }}
              </span>
            </a>
          </li>
        </ul>
      </section>

      <!-- Berita terbaru -->
      <section v-if="news.length > 0" aria-labelledby="judul-berita">
        <SiteSectionHeading
          id="judul-berita"
          title="Berita Terbaru"
          description="Cerita dan rekap dari kegiatan Rohkris"
        >
          <template #action>
            <SiteArrowLink href="/berita">Semua berita</SiteArrowLink>
          </template>
        </SiteSectionHeading>
        <ul class="mt-9 grid gap-5 md:grid-cols-3">
          <li
            v-for="(post, idx) in news"
            :key="post.id"
            class="card-interactive group relative flex animate-fade-up flex-col rounded-card border border-navy-200/80 bg-white p-2.5"
            :style="{ animationDelay: `${Math.min(idx, 6) * 45}ms` }"
          >
            <div
              v-if="post.cover_image_url"
              class="relative aspect-[16/10] overflow-hidden rounded-inner bg-navy-100"
            >
              <SiteCoverImage
                :src="post.cover_image_url"
                alt=""
                :layout="post.cover_image_layout"
                hover-scale
                class="absolute inset-0"
              />
            </div>
            <div class="flex flex-1 flex-col px-3 pb-3 pt-4">
              <p class="text-xs text-navy-500">
                {{ formatTanggalSingkat(post.published_at) ?? "Tanggal belum diatur" }}
              </p>
              <h3 class="mt-2 text-lg font-semibold leading-snug tracking-heading text-navy-950 [overflow-wrap:anywhere]">
                <NuxtLink :to="`/berita/${post.slug}`" class="after:absolute after:inset-0">
                  {{ post.title }}
                </NuxtLink>
              </h3>
              <p v-if="post.excerpt" class="mt-2 line-clamp-3 text-sm leading-relaxed text-navy-600">
                {{ post.excerpt }}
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
    </div>
  </div>
</template>
