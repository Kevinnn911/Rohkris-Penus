<!-- File: app/components/formulir/PilihanBaris.vue -->
<script setup lang="ts">
defineProps<{
  type: "radio" | "checkbox";
  name?: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  change: [checked: boolean];
}>();

function handleChange(event: Event) {
  const target = event.target as HTMLInputElement;
  emit("change", target.checked);
}
</script>

<template>
  <label
    class="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-navy-200 bg-white px-4 py-2.5 transition-[border-color,background-color] duration-150 ease-out hover:border-navy-300 has-checked:border-navy-950 has-checked:bg-gold-50 has-focus-visible:ring-4 has-focus-visible:ring-gold-200"
  >
    <input
      :type="type"
      :name="name"
      :checked="checked"
      :disabled="disabled"
      class="size-4 shrink-0 cursor-pointer accent-navy-950"
      @change="handleChange"
    >
    <span class="text-md text-navy-950 [overflow-wrap:anywhere]">{{ label }}</span>
  </label>
</template>
