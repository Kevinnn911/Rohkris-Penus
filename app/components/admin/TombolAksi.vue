<!-- File: app/components/admin/TombolAksi.vue -->
<script setup lang="ts">
import { computed, ref } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import type { UiIconName } from "#shared/types/ui";
import type { VarianTombol } from "#shared/utils/admin-button-classes";

const props = withDefaults(
  defineProps<{
    label: string;
    onAksi: () => Promise<AdminActionResult>;
    variant?: VarianTombol;
    ikon?: UiIconName | "archive";
    ikonSaja?: boolean;
  }>(),
  {
    variant: "secondary",
    ikon: undefined,
    ikonSaja: false,
  },
);

const sedangProses = ref(false);
const pesan = ref<string | null>(null);
const bulat = computed(() => props.ikonSaja && Boolean(props.ikon));

async function jalankan() {
  sedangProses.value = true;
  pesan.value = null;
  try {
    const hasil = await props.onAksi();
    if (!hasil.ok) pesan.value = hasil.message;
  } catch {
    pesan.value = "Terjadi gangguan.";
  } finally {
    sedangProses.value = false;
  }
}
</script>

<template>
  <span class="inline-flex flex-col items-start gap-1">
    <button
      type="button"
      :class="bulat ? kelasTombolBulat(props.variant) : kelasTombolKecil(props.variant)"
      :title="bulat ? props.label : undefined"
      :disabled="sedangProses"
      :aria-busy="sedangProses"
      @click="jalankan"
    >
      <AdminPemutar v-if="sedangProses" />
      <template v-else-if="props.ikon">
        <AdminIkonArsip v-if="props.ikon === 'archive'" />
        <UiIcon v-else :name="props.ikon" />
      </template>
      <span v-if="bulat" class="sr-only">{{ props.label }}</span>
      <span v-else :class="sedangProses ? 'opacity-70' : undefined">{{ props.label }}</span>
      <span v-if="sedangProses" class="sr-only">(memproses&hellip;)</span>
    </button>
    <span
      v-if="pesan"
      role="alert"
      class="inline-flex max-w-56 items-start gap-1 text-xs font-medium whitespace-normal text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-3.5 shrink-0" />
      {{ pesan }}
    </span>
  </span>
</template>
