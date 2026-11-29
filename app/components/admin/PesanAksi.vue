<!-- File: app/components/admin/PesanAksi.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";

const props = defineProps<{
  result: AdminActionResult | null;
}>();
</script>

<template>
  <div
    v-if="props.result"
    :role="props.result.ok ? 'status' : 'alert'"
    :class="
      cn(
        'flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-sm',
        'transition-[opacity,translate] duration-200 ease-out starting:-translate-y-1 starting:opacity-0',
        props.result.ok
          ? 'border-sage-300 bg-sage-100 text-sage-700'
          : 'border-danger-600/20 bg-danger-50 text-danger-700',
      )
    "
  >
    <span
      aria-hidden="true"
      :class="
        cn(
          'grid size-9 shrink-0 place-items-center rounded-full text-white',
          props.result.ok ? 'bg-sage-600' : 'bg-danger-600',
        )
      "
    >
      <UiIcon :name="props.result.ok ? 'check' : 'alert'" class="size-4" />
    </span>
    <p class="min-w-0 font-medium leading-relaxed [overflow-wrap:anywhere]">
      <span class="sr-only">{{ props.result.ok ? "Berhasil: " : "Gagal: " }}</span>
      {{ props.result.message }}
    </p>
  </div>
</template>
