<!-- File: app/components/admin/TombolKonfirmasi.vue -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import type { UiIconName } from "#shared/types/ui";
import type { VarianTombol } from "#shared/utils/admin-button-classes";

const props = withDefaults(
  defineProps<{
    label: string;
    pesanKonfirmasi: string;
    onKonfirmasi: () => Promise<AdminActionResult>;
    variant?: VarianTombol;
    labelLoading?: string;
    ikon?: UiIconName | "archive";
    ikonSaja?: boolean;
  }>(),
  {
    variant: "danger",
    labelLoading: "Memproses\u2026",
    ikon: undefined,
    ikonSaja: false,
  },
);

const dialogId = useId();
const terbuka = ref(false);
const sedangProses = ref(false);
const pesan = ref<string | null>(null);

const pemicuRef = ref<HTMLButtonElement | null>(null);
const dialogRef = ref<HTMLDivElement | null>(null);
const batalRef = ref<HTMLButtonElement | null>(null);

const destruktif = computed(() => props.variant === "danger");
const bulat = computed(() => props.ikonSaja && Boolean(props.ikon));

let overflowAwal = "";

function tutup() {
  terbuka.value = false;
  pesan.value = null;
  void nextTick(() => {
    pemicuRef.value?.focus();
  });
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    if (!sedangProses.value) {
      tutup();
    }
    return;
  }

  if (event.key === "Tab" && dialogRef.value) {
    const fokusable = dialogRef.value.querySelectorAll<HTMLElement>("button:not(:disabled)");
    const pertama = fokusable[0];
    const terakhir = fokusable[fokusable.length - 1];
    if (!pertama || !terakhir) {
      event.preventDefault();
      return;
    }
    if (!dialogRef.value.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? terakhir : pertama).focus();
      return;
    }
    if (event.shiftKey && document.activeElement === pertama) {
      event.preventDefault();
      terakhir.focus();
    } else if (!event.shiftKey && document.activeElement === terakhir) {
      event.preventDefault();
      pertama.focus();
    }
  }
}

watch(terbuka, (open) => {
  if (!import.meta.client) return;
  if (open) {
    overflowAwal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    void nextTick(() => {
      batalRef.value?.focus();
    });
  } else {
    document.removeEventListener("keydown", onKeyDown);
    document.body.style.overflow = overflowAwal;
  }
});

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  if (terbuka.value) {
    document.removeEventListener("keydown", onKeyDown);
    document.body.style.overflow = overflowAwal;
  }
});

async function jalankan() {
  sedangProses.value = true;
  pesan.value = null;
  try {
    const hasil = await props.onKonfirmasi();
    if (!hasil.ok) {
      pesan.value = hasil.message;
      sedangProses.value = false;
      await nextTick();
      batalRef.value?.focus();
      return;
    }
    tutup();
  } catch {
    pesan.value = "Terjadi gangguan. Silakan coba lagi.";
    await nextTick();
    batalRef.value?.focus();
  } finally {
    sedangProses.value = false;
  }
}
</script>

<template>
  <button
    ref="pemicuRef"
    type="button"
    :class="bulat ? kelasTombolBulat(props.variant) : kelasTombolKecil(props.variant)"
    :title="bulat ? props.label : undefined"
    aria-haspopup="dialog"
    @click="terbuka = true"
  >
    <AdminIkonArsip v-if="props.ikon === 'archive'" />
    <UiIcon v-else-if="props.ikon" :name="props.ikon" />
    <span v-if="bulat" class="sr-only">{{ props.label }}</span>
    <template v-else>{{ props.label }}</template>
  </button>

  <Teleport to="body">
    <div
      v-if="terbuka"
      class="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 transition-opacity duration-200 ease-out starting:opacity-0 sm:items-center sm:p-4"
      @click="($event.target === $event.currentTarget && !sedangProses) && tutup()"
    >
      <div
        ref="dialogRef"
        role="alertdialog"
        aria-modal="true"
        :aria-labelledby="`${dialogId}-judul`"
        :aria-describedby="`${dialogId}-isi`"
        class="w-full max-w-md whitespace-normal rounded-panel bg-white p-6 text-left shadow-float transition-[opacity,scale] duration-200 ease-out starting:scale-[0.96] starting:opacity-0 sm:p-8"
      >
        <span
          aria-hidden="true"
          :class="
            cn(
              'grid size-12 place-items-center rounded-full',
              destruktif
                ? 'bg-danger-50 text-danger-600 ring-1 ring-inset ring-danger-600/15'
                : 'bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80',
            )
          "
        >
          <UiIcon name="alert" class="size-5" />
        </span>
        <h2
          :id="`${dialogId}-judul`"
          class="mt-5 text-2xl font-bold tracking-heading text-navy-950"
        >
          Konfirmasi
        </h2>
        <p :id="`${dialogId}-isi`" class="mt-2 text-md leading-relaxed text-navy-600">
          {{ props.pesanKonfirmasi }}
        </p>

        <p
          v-if="pesan"
          role="alert"
          class="mt-5 flex items-start gap-2 rounded-2xl border border-danger-600/20 bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700"
        >
          <UiIcon name="alert" class="mt-0.5 size-4 shrink-0" />
          <span>{{ pesan }}</span>
        </p>

        <div class="mt-8 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref="batalRef"
            type="button"
            :class="buttonClasses('secondary')"
            :disabled="sedangProses"
            @click="tutup"
          >
            Batal
          </button>
          <UiButton
            type="button"
            :variant="props.variant"
            :disabled="sedangProses"
            :aria-busy="sedangProses"
            @click="jalankan"
          >
            <AdminPemutar v-if="sedangProses" />
            {{ sedangProses ? props.labelLoading : props.label }}
          </UiButton>
        </div>
      </div>
    </div>
  </Teleport>
</template>
