<!-- File: app/components/admin/AturTataLetakFoto.vue -->
<script setup lang="ts">
import { computed, ref } from "vue";

import {
  COVER_FOCUS_PRESETS,
  DEFAULT_COVER_LAYOUT,
  isDefaultCoverLayout,
  parseCoverImageLayout,
  type CoverImageLayout,
  type CoverLayoutFit,
} from "#shared/utils/cover-layout";

const props = withDefaults(
  defineProps<{
    imageUrl: string;
    modelValue: CoverImageLayout;
    cardLabel?: string;
    detailLabel?: string;
  }>(),
  {
    cardLabel: "Kartu (4:3)",
    detailLabel: "Detail (16:9)",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: CoverImageLayout];
}>();

const previewRatio = ref<"card" | "detail">("card");
const dragging = ref(false);
const stageRef = ref<HTMLDivElement | null>(null);

const layout = computed(() => parseCoverImageLayout(props.modelValue));
const isCover = computed(() => layout.value.fit === "cover");
const isDefault = computed(() => isDefaultCoverLayout(layout.value));

function update(patch: Partial<CoverImageLayout>): void {
  emit("update:modelValue", parseCoverImageLayout({ ...layout.value, ...patch }));
}

function setFit(fit: CoverLayoutFit): void {
  update({ fit });
}

function applyPreset(posX: number, posY: number): void {
  update({ fit: "cover", posX, posY });
}

function resetLayout(): void {
  emit("update:modelValue", { ...DEFAULT_COVER_LAYOUT });
}

function updateFocusFromPointer(event: PointerEvent): void {
  const el = stageRef.value;
  if (!el || !isCover.value) return;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const x = Math.round(((event.clientX - rect.left) / rect.width) * 100);
  const y = Math.round(((event.clientY - rect.top) / rect.height) * 100);
  update({
    posX: Math.min(100, Math.max(0, x)),
    posY: Math.min(100, Math.max(0, y)),
  });
}

function onPointerDown(event: PointerEvent): void {
  if (!isCover.value) return;
  dragging.value = true;
  (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
  updateFocusFromPointer(event);
}

function onPointerMove(event: PointerEvent): void {
  if (!dragging.value || !isCover.value) return;
  updateFocusFromPointer(event);
}

function onPointerUp(event: PointerEvent): void {
  if (!dragging.value) return;
  dragging.value = false;
  (event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId);
}
</script>

<template>
  <div
    v-if="props.imageUrl"
    class="rounded-card border border-navy-200/80 bg-ivory-50/70 p-4 sm:p-5"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 class="flex items-center gap-2 text-sm font-semibold text-navy-950">
          <UiIcon name="sliders" class="size-4 text-navy-700" />
          Atur Tata Letak Foto
        </h3>
        <p class="mt-0.5 text-xs leading-relaxed text-navy-600">
          Pilih <strong>Utuh (Tanpa Terpotong)</strong> untuk poster vertikal penuh teks, atau
          <strong>Penuh / Crop</strong> lalu klik/seret titik fokus pada pratinjau.
        </p>
      </div>
      <button
        v-if="!isDefault"
        type="button"
        class="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-navy-200 bg-white px-3 text-xs font-semibold text-navy-700 hover:bg-navy-50 hover:text-navy-950"
        @click="resetLayout"
      >
        Reset bawaan
      </button>
    </div>

    <!-- Mode Tampilan -->
    <div class="mt-4 grid gap-2.5 sm:grid-cols-2">
      <button
        type="button"
        :aria-pressed="layout.fit === 'cover'"
        :class="
          cn(
            'pressable flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-[border-color,background-color] duration-150',
            layout.fit === 'cover'
              ? 'border-navy-950 bg-gold-50 text-navy-950'
              : 'border-navy-200 bg-white text-navy-700 hover:border-navy-300',
          )
        "
        @click="setFit('cover')"
      >
        <UiIcon name="image" class="mt-0.5 size-4 shrink-0" />
        <span class="min-w-0">
          <span class="block text-sm font-semibold text-navy-950">Penuh / Crop</span>
          <span class="mt-0.5 block text-xs leading-relaxed text-navy-600">
            Mengisi penuh bingkai. Atur titik fokus dan zoom agar objek utama tidak terpotong.
          </span>
        </span>
      </button>

      <button
        type="button"
        :aria-pressed="layout.fit === 'contain'"
        :class="
          cn(
            'pressable flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-[border-color,background-color] duration-150',
            layout.fit === 'contain'
              ? 'border-navy-950 bg-gold-50 text-navy-950'
              : 'border-navy-200 bg-white text-navy-700 hover:border-navy-300',
          )
        "
        @click="setFit('contain')"
      >
        <UiIcon name="expand" class="mt-0.5 size-4 shrink-0" />
        <span class="min-w-0">
          <span class="block text-sm font-semibold text-navy-950">Utuh (Tanpa Terpotong)</span>
          <span class="mt-0.5 block text-xs leading-relaxed text-navy-600">
            Menampilkan 100% isi poster di atas latar blur halus. Ideal untuk poster vertikal penuh teks.
          </span>
        </span>
      </button>
    </div>

    <!-- Pratinjau Langsung -->
    <div class="mt-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-semibold text-navy-700">Pratinjau Tampilan Publik</span>
        <div
          role="group"
          aria-label="Pilih rasio pratinjau"
          class="inline-flex rounded-full bg-white p-0.5 ring-1 ring-inset ring-navy-200"
        >
          <button
            type="button"
            :class="
              cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                previewRatio === 'card'
                  ? 'bg-navy-950 text-white'
                  : 'text-navy-600 hover:text-navy-950',
              )
            "
            @click="previewRatio = 'card'"
          >
            {{ props.cardLabel }}
          </button>
          <button
            type="button"
            :class="
              cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                previewRatio === 'detail'
                  ? 'bg-navy-950 text-white'
                  : 'text-navy-600 hover:text-navy-950',
              )
            "
            @click="previewRatio = 'detail'"
          >
            {{ props.detailLabel }}
          </button>
        </div>
      </div>

      <div
        ref="stageRef"
        :class="
          cn(
            'relative mx-auto overflow-hidden rounded-inner border border-navy-200/80 bg-navy-100 select-none',
            previewRatio === 'card' ? 'aspect-[4/3] max-w-md' : 'aspect-[16/9] max-w-xl',
            isCover ? (dragging ? 'cursor-grabbing touch-none' : 'cursor-crosshair touch-none') : '',
          )
        "
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      >
        <SiteCoverImage
          :src="props.imageUrl"
          alt="Pratinjau tata letak foto"
          :layout="layout"
          loading="eager"
        />

        <!-- Penanda titik fokus saat mode Penuh / Crop -->
        <span
          v-if="isCover"
          aria-hidden="true"
          class="pointer-events-none absolute z-10 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-navy-950/60 shadow-soft ring-2 ring-gold-300"
          :style="{ left: `${layout.posX}%`, top: `${layout.posY}%` }"
        />
        <span
          v-if="isCover"
          class="pointer-events-none absolute bottom-2.5 left-2.5 z-10 rounded-full bg-navy-950/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs"
        >
          Klik atau seret untuk memindahkan fokus ({{ layout.posX }}%, {{ layout.posY }}%)
        </span>
      </div>
    </div>

    <!-- Kontrol Presisi (khusus Mode Penuh / Crop) -->
    <div v-if="isCover" class="mt-4 space-y-4 border-t border-navy-200/70 pt-4">
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="mr-1 text-xs font-medium text-navy-600">Preset fokus:</span>
        <button
          v-for="preset in COVER_FOCUS_PRESETS"
          :key="preset.id"
          type="button"
          :class="
            cn(
              'min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors',
              layout.posX === preset.posX && layout.posY === preset.posY
                ? 'border-navy-950 bg-navy-950 text-white'
                : 'border-navy-200 bg-white text-navy-700 hover:border-navy-300 hover:text-navy-950',
            )
          "
          @click="applyPreset(preset.posX, preset.posY)"
        >
          {{ preset.label }}
        </button>
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <label class="block space-y-1">
          <span class="flex items-center justify-between text-xs font-semibold text-navy-800">
            <span>Geser Horizontal</span>
            <span class="tabular-nums text-navy-500">{{ layout.posX }}%</span>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            :value="layout.posX"
            class="w-full accent-navy-950"
            @input="update({ posX: Number(($event.target as HTMLInputElement).value) })"
          >
        </label>

        <label class="block space-y-1">
          <span class="flex items-center justify-between text-xs font-semibold text-navy-800">
            <span>Geser Vertikal</span>
            <span class="tabular-nums text-navy-500">{{ layout.posY }}%</span>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            :value="layout.posY"
            class="w-full accent-navy-950"
            @input="update({ posY: Number(($event.target as HTMLInputElement).value) })"
          >
        </label>

        <label class="block space-y-1">
          <span class="flex items-center justify-between text-xs font-semibold text-navy-800">
            <span>Zoom</span>
            <span class="tabular-nums text-navy-500">{{ layout.zoom }}%</span>
          </span>
          <input
            type="range"
            min="100"
            max="200"
            step="5"
            :value="layout.zoom"
            class="w-full accent-navy-950"
            @input="update({ zoom: Number(($event.target as HTMLInputElement).value) })"
          >
        </label>
      </div>
    </div>
  </div>
</template>
