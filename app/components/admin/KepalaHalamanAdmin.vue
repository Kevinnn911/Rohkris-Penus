<!-- File: app/components/admin/KepalaHalamanAdmin.vue -->
<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    eyebrow?: string;
    judul: string;
    deskripsi?: string;
  }>(),
  {
    eyebrow: undefined,
    deskripsi: undefined,
  },
);
</script>

<template>
  <header class="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
    <div class="min-w-0 max-w-2xl">
      <p v-if="props.eyebrow" class="mb-2 text-sm font-medium text-navy-600">{{ props.eyebrow }}</p>
      <h1 class="text-3xl font-bold leading-[1.08] tracking-display text-balance text-navy-950 [overflow-wrap:anywhere] sm:text-[2.75rem]">
        {{ props.judul }}
      </h1>
      <p
        v-if="$slots.deskripsi || props.deskripsi"
        class="mt-3 text-base leading-relaxed text-navy-500 sm:text-lg"
      >
        <slot name="deskripsi">{{ props.deskripsi }}</slot>
      </p>
      <slot />
    </div>
    <div v-if="$slots.aksi" class="flex shrink-0 flex-wrap items-center gap-3">
      <slot name="aksi" />
    </div>
  </header>
</template>
