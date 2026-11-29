<!-- File: app/components/site/Brand.vue -->
<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    inverted?: boolean;
  }>(),
  {
    inverted: false,
  },
);
</script>

<template>
  <span class="flex items-center gap-2.5">
    <SiteLogoMark :inverted="props.inverted" />
    <span
      :class="
        cn(
          'text-[1.35rem] leading-none tracking-tight',
          props.inverted ? 'text-white' : 'text-navy-950',
        )
      "
    >
      <span class="font-bold">Rohkris</span>
      <span class="font-light">Pelita</span>
    </span>
  </span>
</template>
