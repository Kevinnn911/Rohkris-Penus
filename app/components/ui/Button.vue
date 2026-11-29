<!-- File: app/components/ui/Button.vue -->
<script setup lang="ts">
import type { ButtonSize, ButtonVariant } from "#shared/utils/button-classes";

const props = withDefaults(
  defineProps<{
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
  <button :class="buttonClasses(props.variant, props.size)">
    <slot />
  </button>
</template>
