<!-- File: app/components/ui/ButtonLink.vue -->
<script setup lang="ts">
import type { ButtonSize, ButtonVariant } from "#shared/utils/button-classes";

const props = withDefaults(
  defineProps<{
    href: string;
    variant?: ButtonVariant;
    size?: ButtonSize;
  }>(),
  {
    variant: "primary",
    size: "md",
  },
);
</script>

<template>
  <NuxtLink :to="props.href" :class="buttonClasses(props.variant, props.size)">
    <slot />
  </NuxtLink>
</template>
