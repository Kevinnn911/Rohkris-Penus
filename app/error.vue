<!-- File: app/error.vue -->
<script setup lang="ts">
import { computed, onMounted } from "vue";

type AppErrorPayload = {
  status?: number;
  statusCode?: number;
  statusText?: string;
  statusMessage?: string;
  message?: string;
};

const props = defineProps<{
  error: AppErrorPayload;
}>();

const status = computed(() =>
  Number(props.error?.status ?? props.error?.statusCode ?? 500),
);
const isNotFound = computed(() => status.value === 404);

useHead({
  title: () => (isNotFound.value ? "Halaman tidak ditemukan" : "Terjadi gangguan"),
});

onMounted(() => {
  if (!isNotFound.value) {
    console.error("Terjadi kesalahan pada halaman:", props.error?.message);
  }
});

function handleReset(redirect = "/") {
  clearError({ redirect });
}

function handleRetry() {
  if (import.meta.client) {
    window.location.reload();
    return;
  }
  clearError();
}
</script>

<template>
  <main v-if="isNotFound" class="flex min-h-dvh flex-col bg-ivory-100 p-3 sm:p-5">
    <section class="relative isolate mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center overflow-hidden rounded-hero bg-mist px-5 py-16 text-center sm:px-8 sm:py-20">
      <SiteHeroBackdrop variant="subtle" />

      <div class="flex max-w-2xl animate-fade-up flex-col items-center">
        <p
          aria-hidden="true"
          class="text-[7.5rem] font-bold leading-none tracking-display text-navy-950/90 tabular-nums sm:text-[11rem]"
        >
          404
        </p>

        <h1 class="mt-4 text-3xl font-bold leading-tight tracking-heading text-navy-950 text-balance sm:text-5xl">
          Halaman tidak ditemukan
        </h1>
        <p class="mt-4 max-w-md text-base leading-relaxed text-navy-600 sm:text-lg">
          Halaman yang Anda cari mungkin sudah dipindahkan, dihapus, atau tautannya keliru.
        </p>

        <div class="mt-10 flex flex-wrap justify-center gap-3">
          <a
            href="/"
            :class="buttonClasses('primary', 'lg')"
            @click.prevent="handleReset('/')"
          >
            <UiIcon name="arrow-left" class="size-4" />
            Kembali ke Beranda
          </a>
          <a
            href="/kegiatan"
            :class="buttonClasses('secondary', 'lg')"
            @click.prevent="handleReset('/kegiatan')"
          >
            <UiIcon name="calendar" class="size-4" />
            Lihat Kegiatan
          </a>
        </div>
      </div>
    </section>
  </main>

  <main v-else class="flex min-h-dvh flex-col bg-ivory-100 p-3 sm:p-5">
    <section class="relative isolate mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center overflow-hidden rounded-hero bg-mist px-5 py-16 text-center sm:px-8 sm:py-20">
      <SiteHeroBackdrop variant="subtle" />

      <div class="flex max-w-2xl animate-fade-up flex-col items-center">
        <span
          aria-hidden="true"
          class="grid size-14 place-items-center rounded-full bg-white text-danger-600 shadow-soft ring-1 ring-inset ring-navy-200/80"
        >
          <UiIcon name="alert" class="size-6" />
        </span>

        <p class="mt-6 text-sm font-medium text-navy-600">Ada yang tidak beres</p>
        <h1 class="mt-3 text-4xl font-bold leading-[1.05] tracking-display text-navy-950 text-balance sm:text-6xl">
          Terjadi gangguan
        </h1>
        <p class="mt-4 max-w-md text-base leading-relaxed text-navy-600 sm:text-lg">
          Halaman ini tidak dapat dimuat. Silakan coba lagi beberapa saat lagi.
        </p>

        <div class="mt-10 flex flex-wrap justify-center gap-3">
          <UiButton type="button" variant="primary" size="lg" @click="handleRetry">
            Coba lagi
          </UiButton>
          <a
            href="/"
            :class="buttonClasses('secondary', 'lg')"
            @click.prevent="handleReset('/')"
          >
            <UiIcon name="arrow-left" class="size-4" />
            Kembali ke Beranda
          </a>
        </div>
      </div>
    </section>
  </main>
</template>
