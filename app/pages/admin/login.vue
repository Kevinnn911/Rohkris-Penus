<!-- File: app/pages/admin/login.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminAuthState } from "#shared/utils/admin-route-guard";

definePageMeta({
  layout: "blank",
  middleware: ["admin-login-gate"],
});

useHead({
  title: "Masuk Admin",
  meta: [{ key: "robots", name: "robots", content: "noindex, nofollow, nocache" }],
});

const route = useRoute();
const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);

const pesanError = computed(() =>
  route.query.error === "unauthorized"
    ? "Anda perlu masuk sebagai admin aktif untuk membuka panel."
    : null,
);

const secretKey = computed(() => {
  if (!authState.value?.hasValidKeyParam) return undefined;
  const rawKey = Array.isArray(route.query.key) ? route.query.key[0] : route.query.key;
  return typeof rawKey === "string" && rawKey.trim() ? rawKey.trim() : undefined;
});
</script>

<template>
  <div class="min-h-dvh bg-ivory-100 p-3 sm:p-5">
    <div class="mx-auto grid max-w-7xl gap-4 sm:gap-5 lg:min-h-[calc(100dvh-2.5rem)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <!-- Panel branding -->
      <section
        aria-label="Tentang panel admin"
        class="relative isolate flex flex-col overflow-hidden rounded-hero bg-mist px-5 pb-10 pt-6 sm:px-10 sm:pt-8 lg:px-12 lg:pb-12"
      >
        <SiteHeroBackdrop variant="subtle" />

        <div class="flex items-center justify-between gap-4">
          <NuxtLink to="/" class="rounded-xl">
            <SiteBrand />
            <span class="sr-only"> &mdash; ke beranda</span>
          </NuxtLink>
          <NuxtLink
            to="/"
            class="pressable inline-flex size-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 sm:size-auto sm:min-h-11 sm:px-4"
          >
            <UiIcon name="arrow-left" class="size-4" />
            <span class="sr-only sm:not-sr-only">Kembali ke website</span>
          </NuxtLink>
        </div>

        <div class="mt-10 text-center sm:mt-14 lg:my-auto lg:py-12">
          <p class="text-sm font-medium text-navy-600">Ruang Pengurus</p>
          <h1 class="mt-3 text-5xl font-bold leading-[1.02] tracking-display text-navy-950 text-balance sm:text-7xl">
            Panel Admin
          </h1>
          <p class="mx-auto mt-5 max-w-md text-base leading-relaxed text-navy-600 sm:text-lg">
            Masuk untuk mengelola kegiatan, dokumentasi, dan berita Rohani Kristen SMK PLUS
            Pelita Nusantara.
          </p>

          <ul class="mx-auto mt-8 hidden max-w-md flex-wrap justify-center gap-2.5 text-sm text-navy-800 sm:flex">
            <li class="inline-flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 ring-1 ring-inset ring-navy-200/80">
              <span class="grid size-8 place-items-center rounded-full bg-navy-100 text-navy-950">
                <UiIcon name="shield" class="size-4" />
              </span>
              Akses hanya untuk pengurus yang terdaftar aktif
            </li>
            <li class="inline-flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 ring-1 ring-inset ring-navy-200/80">
              <span class="grid size-8 place-items-center rounded-full bg-navy-100 text-navy-950">
                <UiIcon name="lock" class="size-4" />
              </span>
              Sesi diverifikasi di server pada setiap permintaan
            </li>
          </ul>
        </div>

        <!-- Ayat tema -->
        <figure class="mx-auto mt-10 hidden max-w-sm border-l-2 border-gold-400 pl-4 text-left lg:block">
          <blockquote class="text-base font-semibold leading-snug tracking-tight text-navy-950 text-balance">
            &ldquo;Kamu adalah terang dunia. Kota yang terletak di atas gunung tidak mungkin
            tersembunyi.&rdquo;
          </blockquote>
          <figcaption class="mt-2 text-xs text-navy-600">
            <span class="font-medium text-navy-950">Matius 5:14</span> &middot; Ayat tema
          </figcaption>
        </figure>
      </section>

      <!-- Panel formulir -->
      <section
        aria-labelledby="judul-masuk"
        class="flex items-start justify-center py-4 sm:py-8 lg:items-center lg:py-0"
      >
        <div class="w-full max-w-md">
          <div class="rounded-bar bg-white p-6 shadow-float sm:p-9">
            <span class="grid size-11 place-items-center rounded-full bg-navy-950 text-white">
              <UiIcon name="lock" class="size-5" />
            </span>
            <h2
              id="judul-masuk"
              class="mt-5 text-3xl font-bold tracking-heading text-navy-950 text-balance"
            >
              Masuk ke panel
            </h2>
            <p class="mt-2 text-sm leading-relaxed text-navy-500">
              Gunakan email dan kata sandi akun admin Anda.
            </p>

            <div v-if="authState && !authState.configured" class="mt-6">
              <UiSetupNotice />
            </div>

            <p
              v-if="pesanError"
              role="alert"
              class="mt-6 flex items-start gap-2.5 rounded-2xl border border-warning-600/25 bg-warning-50 px-4 py-3 text-sm font-medium text-warning-700"
            >
              <UiIcon name="alert" class="mt-0.5 size-4 shrink-0" />
              {{ pesanError }}
            </p>

            <div class="mt-7">
              <AdminFormLogin :secret-key="secretKey" />
            </div>
          </div>

          <p class="mt-6 text-center text-xs text-navy-600">
            &copy; 2026 Rohkris SMK PLUS Pelita Nusantara
          </p>
        </div>
      </section>
    </div>
  </div>
</template>
