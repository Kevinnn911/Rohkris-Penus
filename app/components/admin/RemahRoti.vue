<!-- File: app/components/admin/RemahRoti.vue -->
<script setup lang="ts">
const props = defineProps<{
  induk: { href: string; label: string };
  sekarang: string;
}>();
</script>

<template>
  <nav aria-label="Breadcrumb">
    <ol class="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-2 text-sm text-navy-500">
      <li>
        <NuxtLink
          :to="props.induk.href"
          class="pressable group inline-flex min-h-11 items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:ring-navy-300"
        >
          <span
            aria-hidden="true"
            class="grid size-8 place-items-center rounded-full bg-navy-100 transition-colors duration-200 group-hover:bg-navy-200"
          >
            <UiIcon
              name="chevron-left"
              class="size-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
            />
          </span>
          {{ props.induk.label }}
        </NuxtLink>
      </li>
      <li aria-hidden="true" class="text-navy-300">&middot;</li>
      <li class="min-w-0">
        <span aria-current="page" class="line-clamp-1 font-medium text-navy-700">
          {{ props.sekarang }}
        </span>
      </li>
    </ol>
  </nav>
</template>
