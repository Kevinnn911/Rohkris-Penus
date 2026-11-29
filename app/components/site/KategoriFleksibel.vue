<!-- File: app/components/site/KategoriFleksibel.vue -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";

import { EVENT_CATEGORIES, type EventCategory } from "#shared/types/db";

const props = withDefaults(
  defineProps<{
    judulId: string;
    heading?: string;
    kategoriList?: readonly EventCategory[];
    jumlahPerKategori?: Partial<Record<EventCategory, number>>;
  }>(),
  {
    heading: undefined,
    kategoriList: () => EVENT_CATEGORIES,
    jumlahPerKategori: undefined,
  },
);

const containerRef = ref<HTMLDivElement | null>(null);
const containerWidth = ref(1000);

const total = computed(() => props.kategoriList.length);

// 5 set kategori kontinu untuk pergeseran mulus tanpa henti.
const extendedList = computed(() => [
  ...props.kategoriList,
  ...props.kategoriList,
  ...props.kategoriList,
  ...props.kategoriList,
  ...props.kategoriList,
]);

// Mulai di Set 2 (indeks = 2 * total, yaitu 16 untuk 8 kategori).
const currentIndex = ref(2 * props.kategoriList.length);
const isTransitioning = ref(false);
const isNormalizing = ref(false);

let isNavigating = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let resizeObserver: ResizeObserver | null = null;
const touchStartX = ref<number | null>(null);

watch(total, (nextTotal) => {
  if (nextTotal > 0) {
    currentIndex.value = 2 * nextTotal;
  }
});

function navigasi(arah: 1 | -1) {
  if (isNavigating || total.value === 0) return;
  isNavigating = true;

  if (timer) {
    clearTimeout(timer);
    timer = null;
  }

  isTransitioning.value = true;
  currentIndex.value += arah;

  timer = setTimeout(() => {
    const curr = currentIndex.value;
    const len = total.value;
    let target = curr;

    if (curr >= 4 * len) {
      target = curr - 2 * len;
    } else if (curr < len) {
      target = curr + 2 * len;
    }

    if (target !== curr) {
      isTransitioning.value = false;
      isNormalizing.value = true;
      currentIndex.value = target;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          isNormalizing.value = false;
          isNavigating = false;
        });
      });
      return;
    }

    isTransitioning.value = false;
    isNavigating = false;
  }, 600);
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  ) {
    return;
  }

  if (event.key === "ArrowLeft") {
    navigasi(-1);
  } else if (event.key === "ArrowRight") {
    navigasi(1);
  }
}

function handleTouchStart(event: TouchEvent) {
  touchStartX.value = event.touches[0]?.clientX ?? null;
}

function handleTouchEnd(event: TouchEvent) {
  if (touchStartX.value === null) return;
  const touchEndX = event.changedTouches[0]?.clientX ?? 0;
  const selisih = touchStartX.value - touchEndX;
  if (Math.abs(selisih) > 40) {
    if (selisih > 0) {
      navigasi(1);
    } else {
      navigasi(-1);
    }
  }
  touchStartX.value = null;
}

onMounted(() => {
  const el = containerRef.value;
  if (el) {
    const w = el.getBoundingClientRect().width;
    if (w > 0) {
      containerWidth.value = w;
    }
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const measured = entry.contentRect.width;
          if (measured > 0) {
            containerWidth.value = measured;
          }
        }
      });
      resizeObserver.observe(el);
    }
  }
  window.addEventListener("keydown", handleKeyDown);
});

onUnmounted(() => {
  resizeObserver?.disconnect();
  window.removeEventListener("keydown", handleKeyDown);
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
});

const cardWidth = computed(() =>
  containerWidth.value < 640 ? Math.min(containerWidth.value * 0.72, 280) : 340,
);
const gap = computed(() => (containerWidth.value < 640 ? 12 : 24));
const step = computed(() => cardWidth.value + gap.value);
const currentOffset = computed(
  () => (containerWidth.value - cardWidth.value) / 2 - currentIndex.value * step.value,
);
const activeKategoriIndex = computed(() =>
  total.value > 0 ? ((currentIndex.value % total.value) + total.value) % total.value : 0,
);

const tombolNav =
  "pressable grid size-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-950 cursor-pointer";

const cardTransition = computed(() =>
  isTransitioning.value
    ? "transition-all duration-600 ease-[cubic-bezier(0.16,1,0.3,1)]"
    : isNormalizing.value
      ? "transition-none"
      : "transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
);
</script>

<template>
  <section :aria-labelledby="props.judulId" class="space-y-7">
    <!-- Baris heading dan kontrol navigasi -->
    <div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <slot name="heading">{{ props.heading }}</slot>
      <div class="flex flex-wrap items-center gap-2 sm:gap-3">
        <NuxtLink
          to="/kegiatan"
          class="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50"
        >
          <UiIcon name="filter" class="size-4" />
          <span class="hidden sm:inline">Semua</span> Kegiatan
        </NuxtLink>

        <button
          type="button"
          aria-label="Kategori sebelumnya"
          :class="cn(tombolNav, 'bg-white text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50')"
          @click="navigasi(-1)"
        >
          <UiIcon name="chevron-left" class="size-5" />
        </button>
        <button
          type="button"
          aria-label="Kategori berikutnya"
          :class="cn(tombolNav, 'bg-white text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50')"
          @click="navigasi(1)"
        >
          <UiIcon name="chevron-right" class="size-5" />
        </button>
      </div>
    </div>

    <!-- Viewport Carousel dengan Tinggi Terkunci Permanen (Zero-CLS) -->
    <div
      ref="containerRef"
      class="relative mx-auto w-full min-h-[21rem] sm:min-h-[25rem] overflow-x-clip py-3"
      @touchstart="handleTouchStart"
      @touchend="handleTouchEnd"
    >
      <div
        :style="{
          transform: `translate3d(${currentOffset}px, 0, 0)`,
          transition: isTransitioning
            ? 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1)'
            : 'none',
          gap: `${gap}px`,
        }"
        class="flex items-end will-change-transform transform-gpu"
      >
        <div
          v-for="(kategori, i) in extendedList"
          :key="i"
          :style="{ width: `${cardWidth}px` }"
          :aria-current="i - currentIndex === 0 ? 'true' : undefined"
          :aria-hidden="Math.abs(i - currentIndex) > 2 ? 'true' : undefined"
          :role="i - currentIndex === -1 || i - currentIndex === 1 ? 'button' : undefined"
          :tabindex="i - currentIndex === -1 || i - currentIndex === 1 ? 0 : -1"
          :aria-label="
            i - currentIndex === -1 || i - currentIndex === 1
              ? `Pilih kategori ${kategori}`
              : undefined
          "
          :class="
            cn(
              'group relative shrink-0 select-none transform-gpu',
              i - currentIndex === 0
                ? 'z-20 cursor-default'
                : i - currentIndex === -1 || i - currentIndex === 1
                  ? 'z-10 cursor-pointer'
                  : 'z-0 pointer-events-none',
            )
          "
          @click="
            () => {
              const diff = i - currentIndex;
              if (diff === -1) navigasi(-1);
              if (diff === 1) navigasi(1);
            }
          "
          @keydown="
            (e) => {
              const diff = i - currentIndex;
              if ((diff === -1 || diff === 1) && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                navigasi(diff === -1 ? -1 : 1);
              }
            }
          "
        >
          <div
            :class="
              cn(
                'relative flex flex-col justify-between overflow-hidden rounded-bar sm:rounded-panel border p-5 sm:p-7 h-[19.5rem] sm:h-[23.5rem] origin-bottom transform-gpu',
                cardTransition,
                i - currentIndex === 0
                  ? 'bg-navy-950 text-white border-navy-900 shadow-float ring-1 ring-white/10 scale-100 translate-y-0 opacity-100'
                  : i - currentIndex === -1 || i - currentIndex === 1
                    ? 'bg-white text-navy-950 border-navy-200/90 shadow-soft scale-[0.88] translate-y-2 opacity-85 group-hover:opacity-100 group-hover:scale-[0.91] group-hover:-translate-y-1 group-hover:border-navy-400 group-hover:shadow-lift'
                    : 'bg-white/70 text-navy-950 border-navy-200/40 scale-[0.78] translate-y-6 opacity-0 pointer-events-none',
              )
            "
          >
            <!-- Baris Atas: Nomor Urut Riil & Ikon Kategori -->
            <div class="flex items-start justify-between gap-2 sm:gap-3">
              <span
                :class="
                  cn(
                    'grid font-mono font-bold transform-gpu',
                    cardTransition,
                    i - currentIndex === 0
                      ? 'size-8 sm:size-11 place-items-center rounded-xl sm:rounded-2xl bg-white/15 text-xs sm:text-sm text-gold-300 ring-1 ring-white/20'
                      : 'size-7 sm:size-9 place-items-center rounded-lg sm:rounded-xl bg-navy-100 text-[0.7rem] sm:text-xs text-navy-800 group-hover:scale-105 group-hover:bg-navy-200',
                  )
                "
              >
                {{ total > 0 ? (i % total) + 1 : 1 }}
              </span>

              <div
                :class="
                  cn(
                    'grid place-items-center transform-gpu',
                    cardTransition,
                    i - currentIndex === 0
                      ? 'size-9 sm:size-12 rounded-xl sm:rounded-2xl bg-white/10 text-gold-300 ring-1 ring-white/10'
                      : 'size-6 sm:size-9 rounded-lg sm:rounded-xl bg-transparent text-navy-950 group-hover:scale-110',
                  )
                "
              >
                <UiIcon
                  :name="getCategoryInfo(kategori).icon"
                  :class="
                    cn(
                      cardTransition,
                      i - currentIndex === 0 ? 'size-5 sm:size-7' : 'size-5 sm:size-8',
                    )
                  "
                  :stroke-width="i - currentIndex === 0 ? 1.5 : 1.4"
                />
              </div>
            </div>

            <!-- Bagian Tengah: Label Navigasi Sisi, Judul Kategori, dan Deskripsi -->
            <div class="my-auto py-1 sm:py-2">
              <div
                :class="
                  cn(
                    'overflow-hidden transition-all duration-300',
                    i - currentIndex === -1 || i - currentIndex === 1
                      ? 'opacity-100 translate-y-0 mb-1'
                      : 'opacity-0 -translate-y-1 mb-0 pointer-events-none',
                  )
                "
              >
                <p class="text-[0.65rem] sm:text-xs font-semibold uppercase tracking-wider text-navy-400 group-hover:text-gold-600 transition-colors duration-300 truncate">
                  {{ i - currentIndex === -1 ? "Sebelumnya" : "Berikutnya" }}
                </p>
              </div>

              <h3
                :class="
                  cn(
                    'text-lg sm:text-2xl md:text-3xl font-bold tracking-tight leading-tight transform-gpu',
                    cardTransition,
                    i - currentIndex === 0
                      ? 'text-white'
                      : 'text-navy-950 truncate group-hover:text-navy-900',
                  )
                "
              >
                {{ kategori }}
              </h3>

              <p
                :class="
                  cn(
                    'mt-1 sm:mt-1.5 text-xs sm:text-sm leading-relaxed line-clamp-2',
                    cardTransition,
                    i - currentIndex === 0
                      ? 'text-navy-200 opacity-100'
                      : 'text-navy-500 opacity-80',
                  )
                "
              >
                {{ getCategoryInfo(kategori).deskripsi }}
              </p>

              <p
                v-if="props.jumlahPerKategori?.[kategori] !== undefined"
                :class="
                  cn(
                    'mt-1 text-[0.7rem] sm:text-xs font-medium',
                    cardTransition,
                    i - currentIndex === 0 ? 'text-gold-200' : 'text-navy-400',
                  )
                "
              >
                {{ props.jumlahPerKategori[kategori] }} kegiatan aktif
              </p>
            </div>

            <!-- Baris Bawah: Tombol CTA Interaktif -->
            <div
              :class="
                cn(
                  'pt-2 sm:pt-3 transform-gpu',
                  cardTransition,
                  i - currentIndex === 0
                    ? 'opacity-100 translate-y-0 pointer-events-auto'
                    : 'opacity-0 translate-y-3 pointer-events-none',
                )
              "
            >
              <NuxtLink
                :to="`/kegiatan?kategori=${encodeURIComponent(kategori)}`"
                class="pressable group/cta inline-flex w-full items-center justify-between gap-1.5 sm:gap-2 rounded-full bg-gold-300 px-3.5 py-2.5 sm:px-5 sm:py-3 text-xs sm:text-sm font-semibold text-navy-950 hover:bg-gold-200"
                @click.stop
              >
                <span class="truncate">
                  Lihat Kegiatan <span class="hidden sm:inline">{{ kategori }}</span>
                </span>
                <UiIcon
                  name="arrow-right"
                  class="size-3.5 sm:size-4 shrink-0 transition-transform duration-200 ease-out group-hover/cta:translate-x-0.5"
                />
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Indikator posisi numerik dan titik navigasi -->
    <div class="flex items-center justify-center gap-2 pt-1 text-xs text-navy-500">
      <span class="tabular-nums font-medium">{{ activeKategoriIndex + 1 }}</span>
      <div class="flex gap-1.5" aria-hidden="true">
        <span
          v-for="(_, idx) in props.kategoriList"
          :key="idx"
          :class="
            cn(
              'h-1.5 rounded-full transition-[width,background-color] duration-300 ease-out',
              idx === activeKategoriIndex ? 'w-7 bg-navy-950 shadow-sm' : 'w-1.5 bg-navy-200',
            )
          "
        />
      </div>
      <span class="tabular-nums font-medium">{{ total }}</span>
    </div>
  </section>
</template>
