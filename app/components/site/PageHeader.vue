<!-- File: app/components/site/PageHeader.vue -->
<script setup lang="ts">
import type { BreadcrumbItem } from "#shared/types/ui";

const props = defineProps<{
  eyebrow?: string;
  title?: string;
  description?: string;
  breadcrumb?: BreadcrumbItem[];
}>();
</script>

<template>
  <div class="-mt-[5.25rem] sm:-mt-24">
    <section class="relative isolate w-full overflow-hidden bg-ivory-100">
      <SiteHeroBackdrop variant="subtle" />
      <div class="relative mx-auto max-w-6xl px-5 pb-20 pt-28 text-center sm:px-8 sm:pb-24 sm:pt-36">
        <nav
          v-if="props.breadcrumb && props.breadcrumb.length > 0"
          aria-label="Breadcrumb"
          class="mb-8 flex justify-center"
        >
          <ol class="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl bg-white px-4 py-1.5 text-sm text-navy-600 ring-1 ring-inset ring-navy-200/80 sm:rounded-full">
            <li
              v-for="(item, index) in props.breadcrumb"
              :key="`${item.label}-${index}`"
              class="flex items-center gap-2"
            >
              <NuxtLink
                v-if="item.href && index < props.breadcrumb.length - 1"
                :to="item.href"
                class="transition-colors hover:text-navy-950"
              >
                {{ item.label }}
              </NuxtLink>
              <span
                v-else
                :aria-current="index === props.breadcrumb.length - 1 ? 'page' : undefined"
                class="line-clamp-1 font-medium text-navy-950"
              >
                {{ item.label }}
              </span>
              <span
                v-if="index < props.breadcrumb.length - 1"
                aria-hidden="true"
                class="text-navy-300"
              >
                &middot;
              </span>
            </li>
          </ol>
        </nav>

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
