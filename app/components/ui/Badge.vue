<!-- File: app/components/ui/Badge.vue -->
<script setup lang="ts">
import type { BadgeTone } from "#shared/types/ui";

const props = withDefaults(
  defineProps<{
    tone?: BadgeTone;
    size?: "xs" | "sm";
  }>(),
  {
    tone: "neutral",
    size: "xs",
  },
);

const sizeClasses: Record<"xs" | "sm", string> = {
  xs: "text-xs leading-5",
  sm: "text-sm leading-6",
};

const toneTextClasses: Record<BadgeTone, string> = {
  success: "font-semibold text-navy-950",
  warning: "font-semibold text-warning-700",
  danger: "font-semibold text-danger-700",
  info: "font-medium text-navy-700",
  neutral: "font-medium text-navy-500",
  gold: "font-semibold text-navy-950",
};
</script>

<template>
  <span :class="cn('inline-flex items-center', sizeClasses[props.size], toneTextClasses[props.tone])">
    <slot />
  </span>
</template>
