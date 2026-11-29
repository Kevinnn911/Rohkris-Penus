<!-- File: app/components/formulir/Kartu.vue -->
<script setup lang="ts">
withDefaults(
  defineProps<{
    galat?: boolean;
  }>(),
  {
    galat: false,
  },
);
</script>

<template>
  <div
    :class="
      cn(
        'rounded-card border bg-white p-5 transition-[border-color] duration-150 ease-out sm:p-6',
        galat ? 'border-danger-500/60' : 'border-navy-200/80',
      )
    "
  >
    <slot />
  </div>
</template>
