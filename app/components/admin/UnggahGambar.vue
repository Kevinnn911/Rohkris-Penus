<!-- File: app/components/admin/UnggahGambar.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import { UPLOAD_LIMITS, validateUploadFile } from "#shared/utils/validation";

const props = withDefaults(
  defineProps<{
    id: string;
    name: string;
    label: string;
    modelValue: string;
    error?: string[];
  }>(),
  {
    error: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const pesan = ref<string | null>(null);
const gagal = ref(false);
const pending = ref(false);
const sedangSeret = ref(false);
const imgTersembunyi = ref(false);
const inputRef = ref<HTMLInputElement | null>(null);

const adaError = computed(() => Boolean(props.error?.length));
const batasMb = Math.round(UPLOAD_LIMITS.maxBytes / 1024 / 1024);

watch(
  () => props.modelValue,
  () => {
    imgTersembunyi.value = false;
  },
);

async function pilihBerkas(file: File) {
  const cek = validateUploadFile({ type: file.type, size: file.size });
  if (!cek.ok) {
    gagal.value = true;
    pesan.value = cek.message;
    return;
  }

  gagal.value = false;
  pesan.value = "Mengunggah\u2026";
  pending.value = true;

  const formData = new FormData();
  formData.append("file", file);

  try {
    const hasil = await $fetch<AdminActionResult>("/api/admin/media/upload", {
      method: "POST",
      body: formData,
    });
    if (hasil.ok) {
      emit("update:modelValue", hasil.message);
      pesan.value = "Berkas berhasil diunggah.";
      gagal.value = false;
    } else {
      pesan.value = hasil.message;
      gagal.value = true;
    }
  } catch {
    pesan.value =
      "Berkas gagal diunggah. Periksa koneksi atau perkecil ukuran gambar, lalu coba lagi.";
    gagal.value = true;
  } finally {
    pending.value = false;
    if (inputRef.value) inputRef.value.value = "";
  }
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) void pilihBerkas(file);
}

function onDragOver(event: DragEvent) {
  event.preventDefault();
  if (!pending.value) sedangSeret.value = true;
}

function onDragLeave(event: DragEvent) {
  const currentTarget = event.currentTarget as HTMLElement | null;
  if (currentTarget?.contains(event.relatedTarget as Node | null)) return;
  sedangSeret.value = false;
}

function onDrop(event: DragEvent) {
  event.preventDefault();
  sedangSeret.value = false;
  const file = event.dataTransfer?.files?.[0];
  if (file && !pending.value) void pilihBerkas(file);
}

function onUrlInput(event: Event) {
  emit("update:modelValue", (event.target as HTMLInputElement).value);
}

function onImageError() {
  imgTersembunyi.value = true;
  gagal.value = true;
  pesan.value = "Gambar tidak dapat dimuat. Periksa kembali URL-nya.";
}
</script>

<template>
  <div>
    <label :for="props.id" class="block text-sm font-semibold text-navy-950">
      {{ props.label }}
    </label>
    <p :id="`${props.id}-bantuan`" class="mt-1 text-sm leading-relaxed text-navy-500">
      Unggah berkas (JPG, PNG, WebP, AVIF &mdash; maksimal {{ batasMb }} MB) atau tempel URL gambar yang
      diawali https://
    </p>

    <input
      :id="`${props.id}-file`"
      ref="inputRef"
      type="file"
      :accept="UPLOAD_LIMITS.allowedImageTypes.join(',')"
      class="sr-only"
      @change="onFileChange"
    >

    <div
      :class="
        cn(
          'mt-3 overflow-hidden rounded-card border-2 border-dashed transition-colors duration-150',
          sedangSeret
            ? 'border-navy-950 bg-gold-50'
            : adaError
              ? 'border-danger-500/60 bg-danger-50/50'
              : 'border-navy-300 bg-navy-50/60 hover:border-navy-400 hover:bg-navy-50',
        )
      "
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <div v-if="props.modelValue" class="p-2.5">
        <div class="relative overflow-hidden rounded-inner bg-[repeating-conic-gradient(var(--color-navy-100)_0%_25%,white_0%_50%)] bg-[length:20px_20px]">
          <img
            v-show="!imgTersembunyi"
            :key="props.modelValue"
            :src="props.modelValue"
            alt="Pratinjau gambar yang dipilih"
            class="mx-auto max-h-72 w-full object-contain"
            @error="onImageError"
          >
          <span class="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-navy-950 shadow-sm">
            Pratinjau
          </span>
          <div
            v-if="pending"
            class="absolute inset-0 grid place-items-center bg-white/75 backdrop-blur-[2px]"
          >
            <span class="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-navy-950 shadow-soft">
              <UiIcon name="upload" class="size-4" />
              Mengunggah&hellip;
            </span>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-end gap-2 px-1.5 pb-1 pt-3">
          <UiButton
            type="button"
            variant="secondary"
            size="sm"
            class="min-h-11"
            :disabled="pending"
            @click="inputRef?.click()"
          >
            <UiIcon name="upload" class="size-4" />
            {{ pending ? "Mengunggah\u2026" : "Ganti berkas\u2026" }}
          </UiButton>
          <button
            type="button"
            :class="kelasTombolKecil('danger')"
            @click="emit('update:modelValue', '')"
          >
            <UiIcon name="trash" class="size-4" />
            Hapus gambar
          </button>
        </div>
      </div>

      <div v-else class="flex flex-col items-center px-6 py-10 text-center">
        <span
          aria-hidden="true"
          class="grid size-14 place-items-center rounded-full bg-white text-navy-700 ring-1 ring-inset ring-navy-200/80"
        >
          <UiIcon name="upload" class="size-6" />
        </span>
        <p class="mt-4 text-base font-semibold text-navy-950">
          {{ sedangSeret ? "Lepaskan untuk mengunggah" : "Seret gambar ke sini" }}
        </p>
        <p class="mt-1 text-sm text-navy-500">
          JPG, PNG, WebP, atau AVIF hingga {{ batasMb }} MB
        </p>
        <UiButton
          type="button"
          variant="primary"
          size="sm"
          class="mt-5 min-h-11 px-5"
          :disabled="pending"
          @click="inputRef?.click()"
        >
          <UiIcon name="upload" class="size-4" />
          {{ pending ? "Mengunggah\u2026" : "Pilih berkas\u2026" }}
        </UiButton>
      </div>
    </div>

    <div class="mt-4">
      <p aria-hidden="true" class="mb-2 text-sm text-navy-500">
        atau tempel URL gambar
      </p>
      <div class="relative">
        <UiIcon
          name="globe"
          class="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-navy-500"
        />
        <input
          :id="props.id"
          :name="props.name"
          type="text"
          inputmode="url"
          autocomplete="off"
          :spellcheck="false"
          :value="props.modelValue"
          placeholder="https://"
          :aria-describedby="`${props.id}-bantuan${props.error?.length ? ` ${props.id}-error` : ''}`"
          :aria-invalid="props.error?.length ? true : undefined"
          :class="
            cn(
              'block min-h-12 w-full rounded-2xl border py-3 pl-11 pr-4 text-md text-navy-950',
              'placeholder:text-navy-400',
              'transition-[border-color,box-shadow] duration-150 ease-out',
              'focus:outline-none focus:ring-4 focus-visible:outline-none',
              adaError
                ? 'border-danger-500 bg-danger-50 focus:border-danger-600 focus:ring-danger-500/15'
                : 'border-navy-200 bg-white hover:border-navy-300 focus:border-navy-950 focus:ring-gold-200',
            )
          "
          @input="onUrlInput"
        >
      </div>
    </div>

    <p
      v-if="pesan"
      :role="gagal ? 'alert' : 'status'"
      :class="
        cn(
          'mt-2.5 flex items-start gap-1.5 text-sm font-medium',
          gagal ? 'text-danger-700' : 'text-sage-700',
        )
      "
    >
      <UiIcon :name="gagal ? 'alert' : 'check'" class="mt-0.5 size-4 shrink-0" />
      <span>{{ pesan }}</span>
    </p>

    <p
      v-if="props.error?.length"
      :id="`${props.id}-error`"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-0.5 size-4 shrink-0" />
      <span>{{ props.error.join(" ") }}</span>
    </p>
  </div>
</template>
