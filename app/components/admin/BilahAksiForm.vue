<!-- File: app/components/admin/BilahAksiForm.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";

const props = withDefaults(
  defineProps<{
    catatan?: string;
    hasil?: AdminActionResult | null;
  }>(),
  {
    catatan: undefined,
    hasil: null,
  },
);
</script>

<template>
  <div class="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 space-y-2.5 sm:bottom-5">
    <AdminPesanAksi v-if="props.hasil" :result="props.hasil" />
    <div class="flex flex-col gap-3 rounded-bar border border-navy-200/60 bg-white p-2.5 shadow-float sm:flex-row sm:items-center sm:justify-between sm:pl-6">
      <p
        v-if="$slots.catatan || props.catatan"
        class="hidden text-sm leading-relaxed text-navy-500 sm:block"
      >
        <slot name="catatan">{{ props.catatan }}</slot>
      </p>
      <span v-else aria-hidden="true" class="hidden sm:block" />
      <div class="flex flex-wrap items-center justify-end gap-2">
        <slot />
      </div>
    </div>
  </div>
</template>
