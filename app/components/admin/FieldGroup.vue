<!-- File: app/components/admin/FieldGroup.vue -->
<script setup lang="ts">
import type { UiIconName } from "#shared/types/ui";

const props = withDefaults(
  defineProps<{
    judul: string;
    deskripsi?: string;
    ikon?: UiIconName;
  }>(),
  {
    deskripsi: undefined,
    ikon: undefined,
  },
);
</script>

<template>
  <fieldset class="min-w-0 rounded-card border border-navy-200/80 bg-white">
    <legend class="float-left w-full px-5 pt-6 sm:px-8 sm:pt-7">
      <span class="flex items-center gap-3.5">
        <span
          v-if="$slots.ikon || props.ikon"
          aria-hidden="true"
          class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80 [&>svg]:size-5"
        >
          <slot name="ikon">
            <UiIcon v-if="props.ikon" :name="props.ikon" />
          </slot>
        </span>
        <span class="text-xl font-bold tracking-heading text-navy-950">{{ props.judul }}</span>
      </span>
    </legend>
    <div class="clear-both px-5 sm:px-8">
      <p
        v-if="props.deskripsi"
        :class="
          cn(
            'pt-1.5 text-sm leading-relaxed text-navy-500',
            ($slots.ikon || props.ikon) && 'sm:pl-[3.625rem]',
          )
        "
      >
        {{ props.deskripsi }}
      </p>
    </div>
    <div class="mx-5 mt-5 space-y-6 border-t border-navy-100 pb-7 pt-6 sm:mx-8 sm:pb-8">
      <slot />
    </div>
  </fieldset>
</template>
