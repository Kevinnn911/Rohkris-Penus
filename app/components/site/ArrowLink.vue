<!-- File: app/components/site/ArrowLink.vue -->
<script setup lang="ts">
const props = defineProps<{
  href: string;
}>();
</script>

<template>
  <NuxtLink
    :to="props.href"
    class="pressable group inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50"
  >
    <slot />
    <UiIcon
      name="arrow-right"
      class="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
    />
  </NuxtLink>
</template>
