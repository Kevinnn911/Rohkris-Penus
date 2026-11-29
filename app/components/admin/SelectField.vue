<!-- File: app/components/admin/SelectField.vue -->
<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    name: string;
    modelValue?: string | null;
    options: ReadonlyArray<{ value: string; label: string }>;
    wajib?: boolean;
    bantuan?: string;
    error?: string[];
    disabled?: boolean;
  }>(),
  {
    modelValue: undefined,
    wajib: false,
    bantuan: undefined,
    error: undefined,
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const adaError = computed(() => Boolean(props.error?.length));

const selectClass = computed(() =>
  cn(
    "block w-full min-h-12 rounded-2xl border px-4 py-3 text-md text-navy-950 " +
      "placeholder:text-navy-400 " +
      "transition-[border-color,box-shadow,background-color] duration-150 ease-out " +
      "focus:outline-none focus:ring-4 focus-visible:outline-none " +
      "disabled:cursor-not-allowed disabled:bg-navy-50 disabled:text-navy-500 " +
      "cursor-pointer appearance-none pr-12",
    adaError.value
      ? "border-danger-500 bg-danger-50 hover:border-danger-600 focus:border-danger-600 focus:ring-danger-500/15"
      : "border-navy-200 bg-white hover:border-navy-300 focus:border-navy-950 focus:ring-gold-200",
  ),
);

const describedBy = computed(() => {
  const parts: string[] = [];
  if (props.bantuan) parts.push(`${props.id}-bantuan`);
  if (props.error?.length) parts.push(`${props.id}-error`);
  return parts.length > 0 ? parts.join(" ") : undefined;
});

function onChange(event: Event) {
  emit("update:modelValue", (event.target as HTMLSelectElement).value);
}
</script>

<template>
  <div>
    <label :for="props.id" class="block text-sm font-semibold text-navy-950">
      {{ props.label }}
      <span v-if="props.wajib" class="ml-1 text-danger-600" aria-hidden="true">*</span>
      <span v-if="props.wajib" class="sr-only"> (wajib diisi)</span>
    </label>

    <p v-if="props.bantuan" :id="`${props.id}-bantuan`" class="mt-1 text-sm leading-relaxed text-navy-500">
      {{ props.bantuan }}
    </p>

    <div class="relative mt-2.5">
      <select
        :id="props.id"
        :name="props.name"
        :value="props.modelValue ?? props.options[0]?.value ?? ''"
        :disabled="props.disabled"
        :aria-invalid="adaError ? true : undefined"
        :aria-describedby="describedBy"
        :class="selectClass"
        @change="onChange"
      >
        <option v-for="option in props.options" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <span
        aria-hidden="true"
        class="pointer-events-none absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-navy-50 text-navy-700"
      >
        <UiIcon name="chevron-down" class="size-4" :stroke-width="2" />
      </span>
    </div>

    <p
      v-if="props.error?.length"
      :id="`${props.id}-error`"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium leading-snug text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ props.error.join(" ") }}</span>
    </p>
  </div>
</template>
