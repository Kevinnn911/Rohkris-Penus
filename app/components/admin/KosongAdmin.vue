<!-- File: app/components/admin/KosongAdmin.vue -->
<script setup lang="ts">
import type { UiIconName } from "#shared/types/ui";

const props = withDefaults(
  defineProps<{
    ikon?: UiIconName;
    judul: string;
    deskripsi: string;
  }>(),
  {
    ikon: "dove",
  },
);
</script>

<template>
  <div class="rounded-panel border border-navy-200/80 bg-white px-6 py-16 text-center sm:py-20">
    <span
      aria-hidden="true"
      class="mx-auto grid size-14 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80 [&>svg]:size-6"
    >
      <slot name="ikon">
        <UiIcon :name="props.ikon" />
      </slot>
    </span>
    <h2 class="mt-5 text-xl font-bold tracking-heading text-navy-950 sm:text-2xl">
      {{ props.judul }}
    </h2>
    <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-navy-500 sm:text-base">
      {{ props.deskripsi }}
    </p>
    <div v-if="$slots.aksi" class="mt-8 flex justify-center">
      <slot name="aksi" />
    </div>
  </div>
</template>
