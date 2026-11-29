<!-- File: app/components/site/SectionHeading.vue -->
<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    id?: string;
    eyebrow?: string;
    title?: string;
    description?: string;
    align?: "left" | "center";
  }>(),
  {
    id: undefined,
    eyebrow: undefined,
    title: undefined,
    description: undefined,
    align: "left",
  },
);
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-wrap items-end justify-between gap-x-8 gap-y-5',
        props.align === 'center' && 'flex-col items-center text-center',
      )
    "
  >
    <div :class="cn('max-w-2xl', props.align === 'center' && 'mx-auto')">
      <p v-if="props.eyebrow" class="mb-2 text-sm font-medium text-navy-600">{{ props.eyebrow }}</p>
      <h2
        :id="props.id"
        class="text-3xl font-bold leading-tight tracking-heading text-navy-950 text-balance sm:text-[2.125rem]"
      >
        <slot name="title">{{ props.title }}</slot>
      </h2>
      <p v-if="$slots.description || props.description" class="mt-2.5 text-lg text-navy-600">
        <slot name="description">{{ props.description }}</slot>
      </p>
    </div>
    <div v-if="$slots.action" class="flex shrink-0 items-center gap-3">
      <slot name="action" />
    </div>
  </div>
</template>
