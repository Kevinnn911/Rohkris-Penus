<!-- File: app/components/site/PageHeader.vue -->
<script setup lang="ts">
const props = defineProps<{
  eyebrow?: string;
  title?: string;
  description?: string;
}>();
</script>

<template>
  <div class="-mt-[5.25rem] sm:-mt-24">
    <section class="relative isolate w-full overflow-hidden bg-ivory-100">
      <SiteHeroBackdrop variant="subtle" />
      <div class="relative mx-auto max-w-6xl px-5 pb-20 pt-32 text-center sm:px-8 sm:pb-24 sm:pt-40">
        <div class="mx-auto max-w-3xl animate-fade-up">
          <p v-if="props.eyebrow" class="text-sm font-medium text-navy-600">{{ props.eyebrow }}</p>
          <h1 class="mt-3 text-4xl font-bold leading-[1.05] tracking-display text-navy-950 text-balance sm:text-6xl">
            <slot name="title">{{ props.title }}</slot>
          </h1>
          <div
            v-if="$slots.description || props.description"
            class="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-navy-600 sm:text-lg"
          >
            <slot name="description">{{ props.description }}</slot>
          </div>
          <div v-if="$slots.default" class="mt-8">
            <slot />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
