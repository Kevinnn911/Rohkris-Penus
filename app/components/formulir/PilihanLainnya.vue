<!-- File: app/components/formulir/PilihanLainnya.vue -->
<script setup lang="ts">
const props = defineProps<{
  type: "radio" | "checkbox";
  name?: string;
  checked: boolean;
  text: string;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  check: [checked: boolean];
  text: [value: string];
}>();

function handleCheck(event: Event) {
  const target = event.target as HTMLInputElement;
  emit("check", target.checked);
}

function handleFocus() {
  if (!props.checked) {
    emit("check", true);
  }
}

function handleInput(event: Event) {
  const target = event.target as HTMLInputElement;
  emit("text", target.value);
}
</script>

<template>
  <div
    class="flex min-h-12 items-center gap-3 rounded-2xl border border-navy-200 bg-white px-4 py-2 transition-[border-color,background-color] duration-150 ease-out has-checked:border-navy-950 has-checked:bg-gold-50 has-focus-visible:ring-4 has-focus-visible:ring-gold-200"
  >
    <label class="flex shrink-0 cursor-pointer items-center gap-3">
      <input
        :type="type"
        :name="name"
        :checked="checked"
        :disabled="disabled"
        class="size-4 shrink-0 cursor-pointer accent-navy-950"
        @change="handleCheck"
      >
      <span class="text-md text-navy-950">Lainnya:</span>
    </label>
    <input
      type="text"
      :value="text"
      maxlength="500"
      :disabled="disabled"
      aria-label="Isian lainnya"
      class="min-w-0 flex-1 border-b border-navy-200 bg-transparent py-1.5 text-md text-navy-950 focus:border-navy-950 focus:outline-none"
      @focus="handleFocus"
      @input="handleInput"
    >
  </div>
</template>
