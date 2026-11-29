<!-- File: app/components/site/Lightbox.vue -->
<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from "vue";

import type { MediaItemRow } from "#shared/types/db";

const props = defineProps<{
  items: MediaItemRow[];
}>();

const indeksAktif = ref<number | null>(null);
const dialogRef = ref<HTMLDivElement | null>(null);
const pemicuRef = ref<HTMLButtonElement | null>(null);

const TOMBOL_BULAT =
  "pressable grid size-12 shrink-0 place-items-center rounded-full text-navy-950 shadow-float focus-visible:outline-white!";
const TOMBOL_PUTIH = "bg-white hover:bg-navy-100";

const POLA_BENTO = [
  "col-span-2 row-span-2",
  "",
  "row-span-2",
  "",
  "",
  "",
  "col-span-2",
];

function kelasUbin(index: number, total: number): string {
  const batasPola = Math.floor(total / POLA_BENTO.length) * POLA_BENTO.length;
  if (index >= batasPola) return "";
  return POLA_BENTO[index % POLA_BENTO.length] ?? "";
}

function buka(index: number, triggerEl: HTMLButtonElement | null) {
  pemicuRef.value = triggerEl;
  indeksAktif.value = index;
}

function tutup() {
  indeksAktif.value = null;
  nextTick(() => {
    pemicuRef.value?.focus();
  });
}

function berpindah(arah: 1 | -1) {
  if (indeksAktif.value === null || props.items.length === 0) return;
  const berikutnya = indeksAktif.value + arah;
  if (berikutnya < 0) {
    indeksAktif.value = props.items.length - 1;
    return;
  }
  if (berikutnya >= props.items.length) {
    indeksAktif.value = 0;
    return;
  }
  indeksAktif.value = berikutnya;
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    tutup();
    return;
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    berpindah(1);
    return;
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    berpindah(-1);
    return;
  }
  if (event.key === "Tab" && dialogRef.value) {
    const fokusable = dialogRef.value.querySelectorAll<HTMLElement>("button");
    if (fokusable.length === 0) return;
    const pertama = fokusable[0];
    const terakhir = fokusable[fokusable.length - 1];
    if (!pertama || !terakhir) return;

    if (event.shiftKey && document.activeElement === pertama) {
      event.preventDefault();
      terakhir.focus();
    } else if (!event.shiftKey && document.activeElement === terakhir) {
      event.preventDefault();
      pertama.focus();
    }
  }
}

let overflowAwal: string | null = null;

function cleanupListeners() {
  if (!import.meta.client) return;
  document.removeEventListener("keydown", onKeyDown);
  if (overflowAwal !== null) {
    document.body.style.overflow = overflowAwal;
    overflowAwal = null;
  }
}

watch(indeksAktif, async (nextVal, prevVal) => {
  if (!import.meta.client) return;

  if (nextVal !== null && prevVal === null) {
    overflowAwal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    await nextTick();
    dialogRef.value?.querySelector<HTMLElement>("button")?.focus();
  } else if (nextVal === null && prevVal !== null) {
    cleanupListeners();
  }
});

onUnmounted(() => {
  cleanupListeners();
});

const aktif = computed(() =>
  indeksAktif.value === null ? null : (props.items[indeksAktif.value] ?? null),
);
const nomorAktif = computed(() => (indeksAktif.value ?? 0) + 1);
</script>

<template>
  <div>
    <ul class="grid grid-flow-row-dense auto-rows-[10rem] grid-cols-2 gap-3 sm:auto-rows-[13rem] sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
      <li
        v-for="(item, index) in props.items"
        :key="item.id"
        :class="kelasUbin(index, props.items.length)"
      >
        <button
          type="button"
          class="card-interactive group relative block size-full rounded-card border border-navy-200/80 bg-white p-1.5 text-left sm:p-2"
          @click="buka(index, $event.currentTarget as HTMLButtonElement)"
        >
          <span class="relative block size-full overflow-hidden rounded-inner bg-navy-100">
            <img
              :src="item.media_url"
              :alt="item.alt_text"
              loading="lazy"
              decoding="async"
              class="absolute inset-0 size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] group-focus-visible:scale-[1.03]"
            >

            <span
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 bg-navy-950/20 opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
            />
            <span
              aria-hidden="true"
              class="pointer-events-none absolute right-2.5 top-2.5 grid size-9 place-items-center rounded-full bg-white text-navy-950 opacity-0 shadow-sm transition-opacity duration-200 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              <UiIcon name="expand" class="size-4" />
            </span>

            <span
              v-if="item.title || item.taken_at"
              class="pointer-events-none absolute inset-x-2 bottom-2 block rounded-2xl bg-white/95 px-3 py-2 shadow-soft sm:inset-x-3 sm:bottom-3 sm:px-3.5 sm:py-2.5"
            >
              <span
                v-if="item.title"
                class="line-clamp-2 block text-xs font-semibold leading-snug text-navy-950 sm:text-sm"
              >
                {{ item.title }}
              </span>
              <span v-if="item.taken_at" class="mt-0.5 block text-[0.6875rem] text-navy-500">
                {{ formatTanggalSingkat(item.taken_at) }}
              </span>
            </span>
          </span>
          <span class="sr-only">Perbesar gambar: {{ item.alt_text }}</span>
        </button>
      </li>
    </ul>

    <div
      v-if="aktif"
      class="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] transition-opacity duration-200 ease-out starting:opacity-0 sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pt-6"
      @click="
        (event) => {
          if (event.target === event.currentTarget) tutup();
        }
      "
    >
      <div
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        :aria-label="aktif.title ?? aktif.alt_text"
        class="relative flex max-h-full w-full max-w-5xl flex-col overflow-y-auto overscroll-contain p-1.5 text-white transition-[opacity,scale] duration-200 ease-out starting:scale-[0.96] starting:opacity-0 xl:overflow-visible"
      >
        <div class="flex items-center justify-between gap-4 pb-3 sm:pb-4">
          <p
            v-if="props.items.length > 1"
            class="inline-flex min-h-9 items-center rounded-full bg-white/10 px-4 text-sm font-medium tabular-nums text-white ring-1 ring-inset ring-white/15"
            role="status"
          >
            <span aria-hidden="true">
              {{ nomorAktif }}
              <span class="px-1.5 text-navy-300">/</span>
              {{ props.items.length }}
            </span>
            <span class="sr-only">
              {{ nomorAktif }} dari {{ props.items.length }}
            </span>
          </p>
          <span v-else />
          <button
            type="button"
            :class="`${TOMBOL_BULAT} ${TOMBOL_PUTIH}`"
            @click="tutup"
          >
            <UiIcon name="close" class="size-5" />
            <span class="sr-only">Tutup galeri</span>
          </button>
        </div>

        <figure class="flex min-h-0 flex-1 flex-col">
          <div class="relative flex min-h-0 items-center justify-center">
            <img
              :key="aktif.id"
              :src="aktif.media_url"
              :alt="aktif.alt_text"
              decoding="async"
              class="max-h-[68svh] w-auto max-w-full animate-fade-in rounded-card object-contain shadow-modal"
            >

            <template v-if="props.items.length > 1">
              <button
                type="button"
                :class="`${TOMBOL_BULAT} ${TOMBOL_PUTIH} absolute left-2 top-1/2 -translate-y-1/2 sm:left-3 xl:-left-20`"
                @click="berpindah(-1)"
              >
                <UiIcon name="chevron-left" class="size-5" />
                <span class="sr-only">Sebelumnya</span>
              </button>
              <button
                type="button"
                :class="`${TOMBOL_BULAT} ${TOMBOL_PUTIH} absolute right-2 top-1/2 -translate-y-1/2 sm:right-3 xl:-right-20`"
                @click="berpindah(1)"
              >
                <UiIcon name="chevron-right" class="size-5" />
                <span class="sr-only">Berikutnya</span>
              </button>
            </template>
          </div>

          <figcaption
            v-if="aktif.title || aktif.taken_at || aktif.caption"
            class="mx-auto mt-5 w-full max-w-2xl text-center"
          >
            <p v-if="aktif.taken_at" class="text-sm font-medium text-gold-300">
              {{ formatTanggalSingkat(aktif.taken_at) }}
            </p>
            <h2
              v-if="aktif.title"
              class="mt-1.5 text-xl font-bold leading-snug tracking-heading text-white text-balance [overflow-wrap:anywhere] sm:text-2xl"
            >
              {{ aktif.title }}
            </h2>
            <p v-if="aktif.caption" class="mt-2 text-sm leading-relaxed text-navy-300">
              {{ aktif.caption }}
            </p>
          </figcaption>
        </figure>
      </div>
    </div>
  </div>
</template>
