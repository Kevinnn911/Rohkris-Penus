<!-- File: app/components/site/LogoMark.vue -->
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
  <span
    aria-hidden="true"
    :class="
      cn(
        'grid size-9 shrink-0 place-items-center rounded-xl',
        props.inverted ? 'bg-white text-navy-950' : 'bg-navy-950 text-gold-300',
      )
    "
  >
    <UiIcon name="cross" class="size-[1.15rem]" :stroke-width="2.5" />
  </span>
</template>
