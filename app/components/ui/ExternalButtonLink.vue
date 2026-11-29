<!-- File: app/components/ui/ExternalButtonLink.vue -->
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
  <a
    :href="props.href"
    target="_blank"
    rel="noopener noreferrer"
    :class="buttonClasses(props.variant, props.size)"
  >
    <slot />
  </a>
</template>
