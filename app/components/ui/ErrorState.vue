<!-- File: app/components/ui/ErrorState.vue -->
<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title?: string;
    description?: string;
  }>(),
  {
    title: "Terjadi gangguan",
    description: "Data tidak dapat dimuat saat ini. Silakan muat ulang halaman beberapa saat lagi.",
  },
);
</script>

<template>
  <div
    role="alert"
    class="rounded-panel border border-danger-600/15 bg-danger-50 px-6 py-12 text-center"
  >
    <span class="mx-auto grid size-14 place-items-center rounded-full bg-white text-danger-600 shadow-soft ring-1 ring-danger-600/15">
      <UiIcon name="alert" class="size-6" />
    </span>
    <h3 class="mt-5 text-xl font-semibold text-danger-700">{{ props.title }}</h3>
    <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-navy-700">{{ props.description }}</p>
    <div v-if="$slots.action" class="mt-6 flex justify-center">
      <slot name="action" />
    </div>
  </div>
</template>
