<!-- File: app/components/ui/EmptyState.vue -->
<script setup lang="ts">
import type { UiIconName } from "#shared/types/ui";

const props = withDefaults(
  defineProps<{
    title: string;
    description?: string;
    icon?: UiIconName;
  }>(),
  {
    description: undefined,
    icon: "dove",
  },
);
</script>

<template>
  <div class="relative overflow-hidden rounded-panel border border-navy-200/80 bg-white px-6 py-16 text-center">
    <div class="relative">
      <span class="mx-auto grid size-14 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80">
        <slot name="icon">
          <UiIcon :name="props.icon" class="size-6" />
        </slot>
      </span>
      <h3 class="mt-5 text-xl font-semibold tracking-heading text-navy-950">{{ props.title }}</h3>
      <p v-if="props.description" class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-navy-600">
        {{ props.description }}
      </p>
      <div v-if="$slots.action" class="mt-7 flex justify-center">
        <slot name="action" />
      </div>
    </div>
  </div>
</template>
