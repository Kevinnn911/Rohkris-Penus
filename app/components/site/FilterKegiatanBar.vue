<!-- File: app/components/site/FilterKegiatanBar.vue -->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";

import { EVENT_CATEGORIES } from "#shared/types/db";

const STATUS_OPTIONS = [
  { value: "semua", label: "Semua" },
  { value: "mendatang", label: "Mendatang" },
  { value: "pendaftaran", label: "Buka Daftar" },
  { value: "arsip", label: "Arsip" },
] as const;

const props = defineProps<{
  kategoriAktif: string;
  statusAktif: string;
  kataKunci: string;
  totalHasil: number;
}>();

const emit = defineEmits<{
  "update:kataKunci": [value: string];
  reset: [];
}>();

const open = ref(false);
const barRef = ref<HTMLDivElement | null>(null);
const toggleButtonRef = ref<HTMLButtonElement | null>(null);
const catFlowRef = ref<HTMLDivElement | null>(null);
const statusFlowRef = ref<HTMLDivElement | null>(null);

const categoryOptions = ["semua", ...EVENT_CATEGORIES] as const;

const catIndicator = useSlidingIndicator(catFlowRef);
const statusIndicator = useSlidingIndicator(statusFlowRef);

const adaFilterPilihan = computed(
  () => props.kategoriAktif !== "semua" || props.statusAktif !== "semua",
);

const adaFilterApaPun = computed(
  () => adaFilterPilihan.value || props.kataKunci.trim().length > 0,
);

const labelStatusAktif = computed(
  () => STATUS_OPTIONS.find((item) => item.value === props.statusAktif)?.label ?? "Semua",
);

const ringkasanAktif = computed(() => {
  const parts: string[] = [];
  if (props.kategoriAktif !== "semua") {
    parts.push(props.kategoriAktif);
  }
  if (props.statusAktif !== "semua") {
    parts.push(labelStatusAktif.value);
  }
  return parts.join(" \u00b7 ");
});

function hrefDengan(patch: { kategori?: string; status?: string }): string {
  const next = new URLSearchParams();
  const kategori = patch.kategori ?? props.kategoriAktif;
  const status = patch.status ?? props.statusAktif;
  if (kategori !== "semua") next.set("kategori", kategori);
  if (status !== "semua") next.set("status", status);
  const query = next.toString();
  return query ? `/kegiatan?${query}` : "/kegiatan";
}

function handleSearchInput(event: Event) {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    emit("update:kataKunci", target.value);
  }
}

let syncTimers: ReturnType<typeof setTimeout>[] = [];

function clearSyncTimers() {
  for (const id of syncTimers) {
    clearTimeout(id);
  }
  syncTimers = [];
}

function scheduleIndicatorSync() {
  if (!import.meta.client) return;
  clearSyncTimers();
  nextTick(() => {
    catIndicator.syncActive();
    statusIndicator.syncActive();
  });
  if (open.value) {
    syncTimers.push(
      setTimeout(() => {
        catIndicator.syncActive();
        statusIndicator.syncActive();
      }, 180),
      setTimeout(() => {
        catIndicator.syncActive();
        statusIndicator.syncActive();
      }, 400),
    );
  }
}

watch(
  [() => props.kategoriAktif, () => props.statusAktif, open],
  () => {
    catIndicator.onContainerLeave();
    statusIndicator.onContainerLeave();
    scheduleIndicatorSync();
  },
  { flush: "post" },
);

function handlePointerDownOutside(event: PointerEvent) {
  if (!open.value) return;
  const target = event.target;
  if (barRef.value && target instanceof Node && !barRef.value.contains(target)) {
    open.value = false;
  }
}

function handleKeyDown(event: KeyboardEvent) {
  if (open.value && event.key === "Escape") {
    open.value = false;
    nextTick(() => {
      toggleButtonRef.value?.focus();
    });
  }
}

onMounted(() => {
  document.addEventListener("pointerdown", handlePointerDownOutside);
  document.addEventListener("keydown", handleKeyDown);
  scheduleIndicatorSync();
});

onUnmounted(() => {
  clearSyncTimers();
  if (import.meta.client) {
    document.removeEventListener("pointerdown", handlePointerDownOutside);
    document.removeEventListener("keydown", handleKeyDown);
  }
});
</script>

<template>
  <div class="relative z-10 mx-auto -mt-8 max-w-6xl px-4 sm:-mt-10 sm:px-8">
    <div
      ref="barRef"
      class="filter-bar-shell rounded-bar bg-white p-2 shadow-float ring-1 ring-navy-100 sm:p-3"
    >
      <!-- Selalu 1 baris ramping di mobile maupun desktop -->
      <div class="flex flex-nowrap items-center gap-2 sm:gap-3">
        <button
          ref="toggleButtonRef"
          type="button"
          :aria-expanded="open"
          :aria-label="open ? 'Tutup filter kegiatan' : 'Buka filter kegiatan'"
          aria-controls="panel-filter-kegiatan"
          class="pressable relative inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-navy-950 p-1.5 text-xs font-bold text-white hover:bg-navy-800 sm:gap-2.5 sm:py-1.5 sm:pl-1.5 sm:pr-4 sm:text-sm"
          @click="open = !open"
        >
          <span
            aria-hidden="true"
            :class="
              cn(
                'grid size-9 shrink-0 place-items-center rounded-full bg-gold-300 text-navy-950 transition-transform duration-300 ease-out',
                open ? 'rotate-90' : 'rotate-0',
              )
            "
          >
            <UiIcon name="sliders" class="size-4" />
          </span>

          <!-- Titik penanda filter aktif khusus mode tombol ringkas ponsel -->
          <span
            v-if="adaFilterPilihan"
            aria-hidden="true"
            class="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-gold-300 ring-2 ring-white sm:hidden"
          />

          <!-- Label penuh pada tablet & desktop -->
          <span class="hidden whitespace-nowrap sm:inline">
            {{ open ? "Tutup Filter" : "Filter Kegiatan" }}
          </span>
          <span
            v-if="adaFilterPilihan"
            class="hidden max-w-[13rem] truncate rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-gold-300 lg:inline"
          >
            {{ ringkasanAktif }}
          </span>
        </button>

        <span
          aria-hidden="true"
          class="hidden h-6 w-px shrink-0 bg-navy-200/80 sm:block"
        />

        <!-- Kolom pencarian cepat menyesuaikan lebar layar secara fleksibel dalam 1 baris -->
        <div
          class="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-ivory-100/80 px-3 py-1 transition-[background-color,box-shadow] duration-200 focus-within:bg-ivory-100 focus-within:ring-2 focus-within:ring-navy-950 sm:bg-transparent sm:px-2.5 sm:focus-within:bg-ivory-100/70"
        >
          <UiIcon name="search" class="size-4 shrink-0 text-navy-500" />
          <input
            :value="props.kataKunci"
            type="search"
            placeholder="Cari kegiatan..."
            aria-label="Cari kegiatan"
            class="min-w-0 flex-1 bg-transparent text-sm text-navy-950 placeholder:text-navy-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            @input="handleSearchInput"
          >
          <button
            v-if="props.kataKunci"
            type="button"
            aria-label="Hapus kata kunci pencarian"
            class="pressable grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-navy-200/80 text-navy-700 hover:bg-navy-200 hover:text-navy-950"
            @click="emit('update:kataKunci', '')"
          >
            <UiIcon name="close" class="size-3.5" />
          </button>
        </div>

        <div class="flex shrink-0 items-center gap-1.5 pr-1 text-xs text-navy-600 sm:gap-2.5 sm:pr-2 sm:text-sm">
          <button
            v-if="adaFilterApaPun"
            type="button"
            aria-label="Atur ulang filter kegiatan"
            class="pressable inline-flex size-10 cursor-pointer items-center justify-center gap-1 rounded-full bg-ivory-100 text-xs font-semibold text-navy-950 hover:bg-ivory-200 sm:size-auto sm:min-h-10 sm:px-3.5 sm:py-1.5"
            @click="emit('reset')"
          >
            <UiIcon name="close" class="size-3.5 shrink-0" />
            <span class="hidden sm:inline">Reset</span>
          </button>
          <span
            :class="
              cn(
                'whitespace-nowrap',
                adaFilterApaPun && 'hidden sm:inline',
              )
            "
          >
            <strong class="font-bold tabular-nums text-navy-950">{{ props.totalHasil }}</strong>
            <span class="hidden sm:inline"> kegiatan</span>
            <span class="sm:hidden"> acara</span>
          </span>
        </div>
      </div>

      <!-- Laci filter halus dengan animasi beruntun dan pil terbang 2D -->
      <div
        id="panel-filter-kegiatan"
        class="kinetic-drawer"
        :data-open="String(open)"
        :aria-hidden="!open"
        :inert="!open"
      >
        <div class="kinetic-drawer-inner">
          <div class="mt-3 space-y-3 border-t border-navy-100 px-0.5 pt-3">
            <!-- Baris Kategori -->
            <section aria-label="Saring berdasarkan kategori">
              <div
                ref="catFlowRef"
                class="filter-cat-flow relative"
                @mouseleave="catIndicator.onContainerLeave()"
              >
                <div
                  aria-hidden="true"
                  class="kinetic-ghost-pill bg-ivory-100"
                  :style="catIndicator.ghostStyle.value"
                />
                <div
                  aria-hidden="true"
                  class="kinetic-flying-pill bg-gold-300"
                  :style="catIndicator.activeStyle.value"
                />
                <NuxtLink
                  v-for="(kategori, idx) in categoryOptions"
                  :key="kategori"
                  :to="hrefDengan({ kategori })"
                  :data-active="kategori === props.kategoriAktif ? 'true' : 'false'"
                  :aria-current="kategori === props.kategoriAktif ? 'true' : undefined"
                  :tabindex="open ? 0 : -1"
                  :style="{ transitionDelay: `${idx * 18}ms` }"
                  :class="
                    cn(
                      'kinetic-cascade-item pressable relative z-10 inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold',
                      kategori === props.kategoriAktif
                        ? cn('text-navy-950', !catIndicator.ready.value && 'bg-gold-300')
                        : 'text-navy-600 hover:text-navy-950',
                    )
                  "
                  @mouseenter="catIndicator.onItemEnter($event.currentTarget, kategori === props.kategoriAktif)"
                >
                  <UiIcon
                    :name="kategori === 'semua' ? 'grid' : getCategoryInfo(kategori).icon"
                    class="size-3.5 shrink-0"
                    :stroke-width="1.8"
                  />
                  <span>{{ kategori === "semua" ? "Semua" : kategori }}</span>
                </NuxtLink>
              </div>
            </section>

            <!-- Garis pemisah tenang + baris Status -->
            <section
              aria-label="Saring berdasarkan status"
              class="border-t border-navy-100 pt-3"
            >
              <div
                ref="statusFlowRef"
                class="filter-status-flow relative"
                @mouseleave="statusIndicator.onContainerLeave()"
              >
                <div
                  aria-hidden="true"
                  class="kinetic-ghost-pill bg-ivory-100"
                  :style="statusIndicator.ghostStyle.value"
                />
                <div
                  aria-hidden="true"
                  class="kinetic-flying-pill bg-navy-950"
                  :style="statusIndicator.activeStyle.value"
                />
                <NuxtLink
                  v-for="(item, idx) in STATUS_OPTIONS"
                  :key="item.value"
                  :to="hrefDengan({ status: item.value })"
                  :data-active="item.value === props.statusAktif ? 'true' : 'false'"
                  :aria-current="item.value === props.statusAktif ? 'true' : undefined"
                  :tabindex="open ? 0 : -1"
                  :style="{ transitionDelay: `${(idx + 5) * 18}ms` }"
                  :class="
                    cn(
                      'kinetic-cascade-item pressable relative z-10 inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold',
                      item.value === props.statusAktif
                        ? cn('text-white', !statusIndicator.ready.value && 'bg-navy-950')
                        : 'text-navy-600 hover:text-navy-950',
                    )
                  "
                  @mouseenter="statusIndicator.onItemEnter($event.currentTarget, item.value === props.statusAktif)"
                >
                  {{ item.label }}
                </NuxtLink>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
