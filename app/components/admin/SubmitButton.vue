<!-- File: app/components/admin/SubmitButton.vue -->
<script setup lang="ts">
import type { ButtonVariant } from "#shared/utils/button-classes";

const props = withDefaults(
  defineProps<{
    pending?: boolean;
    labelLoading?: string;
    variant?: ButtonVariant;
  }>(),
  {
    pending: false,
    labelLoading: "Menyimpan\u2026",
    variant: "primary",
  },
);
</script>

<template>
  <UiButton
    type="submit"
    :variant="props.variant"
    :disabled="props.pending"
    :aria-busy="props.pending"
    class="px-6"
  >
    <template v-if="props.pending">
      <AdminPemutar />
      {{ props.labelLoading }}
    </template>
    <template v-else>
      <slot />
    </template>
  </UiButton>
</template>
