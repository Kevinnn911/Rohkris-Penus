<!-- File: app/components/admin/CheckboxField.vue -->
<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    name: string;
    modelValue?: boolean;
    bantuan?: string;
    disabled?: boolean;
  }>(),
  {
    modelValue: false,
    bantuan: undefined,
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();

function onChange(event: Event) {
  emit("update:modelValue", (event.target as HTMLInputElement).checked);
}
</script>

<template>
  <div class="relative flex items-start gap-4 rounded-2xl border border-navy-200 bg-white p-4 transition-[border-color,background-color,scale] duration-150 ease-out hover:border-navy-300 active:scale-[0.99] has-checked:border-navy-950 has-checked:bg-gold-50 has-focus-visible:ring-4 has-focus-visible:ring-gold-200 sm:p-5">
    <input
      :id="props.id"
      :name="props.name"
      type="checkbox"
      :checked="props.modelValue"
      :disabled="props.disabled"
      :aria-describedby="props.bantuan ? `${props.id}-bantuan` : undefined"
      class="mt-0.5 size-5 shrink-0 cursor-pointer rounded-md border-navy-300 accent-navy-950"
      @change="onChange"
    >
    <div class="min-w-0">
      <label
        :for="props.id"
        class="cursor-pointer text-md font-semibold text-navy-950 after:absolute after:inset-0 after:rounded-2xl"
      >
        {{ props.label }}
      </label>
      <p v-if="props.bantuan" :id="`${props.id}-bantuan`" class="mt-1 text-sm leading-relaxed text-navy-500">
        {{ props.bantuan }}
      </p>
    </div>
  </div>
</template>
