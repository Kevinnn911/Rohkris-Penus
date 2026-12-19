<!-- File: app/components/ui/Badge.vue -->
<script setup lang="ts">
import type { BadgeTone } from "#shared/types/ui";

const props = withDefaults(
  defineProps<{
    tone?: BadgeTone;
    dot?: boolean;
    size?: "xs" | "sm";
  }>(),
  {
    tone: "neutral",
    dot: true,
    size: "xs",
  },
);

const sizeClasses: Record<"xs" | "sm", string> = {
  xs: "text-xs leading-5",
  sm: "text-sm leading-6",
};

const toneTextClasses: Record<BadgeTone, string> = {
  success: "text-success-700",
  warning: "text-warning-700",
  danger: "text-danger-700",
  info: "text-info-700",
  neutral: "text-navy-700",
  gold: "text-gold-700",
};

const toneDotClasses: Record<BadgeTone, string> = {
  success: "bg-success-600",
  warning: "bg-warning-500",
  danger: "bg-danger-600",
  info: "bg-info-600",
  neutral: "bg-navy-400",
  gold: "bg-gold-500",
};
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex items-center gap-1.5 font-semibold tracking-[0.01em]',
        sizeClasses[props.size],
        toneTextClasses[props.tone],
      )
    "
  >
    <span
      v-if="props.dot"
      aria-hidden="true"
      :class="cn('size-1.5 shrink-0 rounded-full', toneDotClasses[props.tone])"
    />
    <slot />
  </span>
</template>
