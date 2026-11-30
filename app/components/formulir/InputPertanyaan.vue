<!-- File: app/components/formulir/InputPertanyaan.vue -->
<script setup lang="ts">
import { computed, ref, useId } from "vue";

import {
  FORM_LIMITS,
  type AnswerValue,
  type CheckboxesAnswer,
  type ChoiceAnswer,
  type FileKind,
  type Question,
} from "#shared/types/forms";
import type { BerkasLama } from "#shared/types/formulir-publik";
import { acceptAttribute, FILE_KIND_LABEL, formatUkuran } from "#shared/utils/forms/file-ui";

const props = withDefaults(
  defineProps<{
    question: Question;
    modelValue: AnswerValue | undefined;
    error?: string;
    files?: File[];
    keptFiles?: BerkasLama[];
    totalOtherFileBytes?: number;
    disabled?: boolean;
  }>(),
  {
    error: undefined,
    files: () => [],
    keptFiles: () => [],
    totalOtherFileBytes: 0,
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: AnswerValue | undefined];
  "update:files": [files: File[]];
  "update:keptFiles": [files: BerkasLama[]];
}>();

const clientFileWarning = ref<string | null>(null);
const compressingFile = ref(false);

const kontrol =
  "block w-full min-h-12 rounded-2xl border bg-white px-4 py-3 text-md text-navy-950 placeholder:text-navy-400 " +
  "transition-[border-color,box-shadow] duration-150 ease-out focus:outline-none focus:ring-4 " +
  "focus:border-navy-950 focus:ring-gold-200 disabled:cursor-not-allowed disabled:bg-navy-50";

const kelasJudul = "block text-md font-semibold leading-snug text-navy-950";

function kelasKontrol(error?: string): string {
  return cn(
    kontrol,
    error ? "border-danger-500 bg-danger-50" : "border-navy-200 hover:border-navy-300",
  );
}

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}

const uid = useId();
const id = computed(() => `q-${props.question.id}-${uid}`);
const idDesk = computed(() => `${id.value}-desk`);
const idErr = computed(() => `${id.value}-err`);
const describedBy = computed(() => {
  const parts = [
    props.question.description ? idDesk.value : null,
    props.error ? idErr.value : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : undefined;
});

const shortTextMeta = computed(() => {
  if (props.question.kind !== "short_text") {
    return {
      type: "text" as const,
      inputMode: undefined,
      autoComplete: "off",
      maxLength: 500,
    };
  }
  const v = props.question.validation;
  const titleLower = props.question.title.toLowerCase();
  const inferredAutoComplete =
    v?.type === "email"
      ? "email"
      : v?.type === "phone"
        ? "tel"
        : /\bnama\b/.test(titleLower)
          ? "name"
          : /(sekolah|instansi|kelas|gereja)/.test(titleLower)
            ? "organization"
            : "off";
  return {
    type: v?.type === "email" ? "email" : v?.type === "phone" ? "tel" : "text",
    inputMode:
      v?.type === "number"
        ? ("decimal" as const)
        : v?.type === "phone"
          ? ("tel" as const)
          : v?.type === "email"
            ? ("email" as const)
            : undefined,
    autoComplete: inferredAutoComplete,
    maxLength: v?.type === "length" && v.max ? v.max : 500,
  };
});

const stringValue = computed(() => (typeof props.modelValue === "string" ? props.modelValue : ""));

const mcRecord = computed(
  () => asRecord(props.modelValue) as Partial<ChoiceAnswer> & Record<string, unknown>,
);
const mcSelected = computed(() =>
  typeof mcRecord.value.c === "string"
    ? mcRecord.value.c
    : "other" in mcRecord.value
      ? "__other"
      : null,
);
const mcOtherText = computed(() =>
  typeof mcRecord.value.other === "string" ? mcRecord.value.other : "",
);

const cbRecord = computed(() => asRecord(props.modelValue) as Partial<CheckboxesAnswer>);
const cbSelectedSet = computed(
  () => new Set(Array.isArray(cbRecord.value.c) ? cbRecord.value.c : []),
);
const cbOtherActive = computed(() => typeof cbRecord.value.other === "string");

const dropdownValue = computed(() => {
  const v = asRecord(props.modelValue);
  return typeof v.c === "string" ? v.c : "";
});

const scaleNumbers = computed(() => {
  if (props.question.kind !== "linear_scale") return [];
  const angka: number[] = [];
  for (let n = props.question.min; n <= props.question.max; n += 1) angka.push(n);
  return angka;
});

const gridRecord = computed(() => asRecord(props.modelValue));

type DisplayFileItem =
  | { key: string; name: string; size: number; kind: "kept"; keptId: string }
  | { key: string; name: string; size: number; kind: "new"; newIndex: number };

const displayFiles = computed<DisplayFileItem[]>(() => [
  ...props.keptFiles.map((f) => ({
    key: f.id,
    name: f.name,
    size: f.size,
    kind: "kept" as const,
    keptId: f.id,
  })),
  ...props.files.map((f, i) => ({
    key: `baru-${i}`,
    name: f.name,
    size: f.size,
    kind: "new" as const,
    newIndex: i,
  })),
]);

const totalFileCount = computed(() => props.files.length + props.keptFiles.length);
const fileLimitReached = computed(() =>
  props.question.kind === "file_upload" ? totalFileCount.value >= props.question.maxFiles : true,
);

function onShortTextInput(event: Event) {
  const target = event.target as HTMLInputElement;
  emit("update:modelValue", target.value);
}

function onParagraphInput(event: Event) {
  const target = event.target as HTMLTextAreaElement;
  emit("update:modelValue", target.value);
}

function updateCheckboxes(ids: Set<string>, other: string | undefined) {
  if (ids.size === 0 && other === undefined) {
    emit("update:modelValue", undefined);
    return;
  }
  emit("update:modelValue", other !== undefined ? { c: [...ids], other } : { c: [...ids] });
}

function toggleCheckboxOption(optionId: string, checked: boolean) {
  const next = new Set(cbSelectedSet.value);
  if (checked) next.add(optionId);
  else next.delete(optionId);
  updateCheckboxes(next, cbRecord.value.other);
}

function onDropdownChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  emit("update:modelValue", target.value ? { c: target.value } : undefined);
}

function setGridRow(rowId: string, val: string | string[] | undefined) {
  const next =
    val === undefined || (Array.isArray(val) && val.length === 0)
      ? Object.fromEntries(Object.entries(gridRecord.value).filter(([k]) => k !== rowId))
      : { ...gridRecord.value, [rowId]: val };
  emit("update:modelValue", Object.keys(next).length ? (next as AnswerValue) : undefined);
}

function isGridCellChecked(rowId: string, colId: string, many: boolean): boolean {
  const isi = gridRecord.value[rowId];
  return many ? Array.isArray(isi) && isi.includes(colId) : isi === colId;
}

function onGridCellChange(rowId: string, colId: string, many: boolean, event: Event) {
  if (!many) {
    setGridRow(rowId, colId);
    return;
  }
  const target = event.target as HTMLInputElement;
  const isi = gridRecord.value[rowId];
  const lama = Array.isArray(isi) ? (isi as string[]) : [];
  setGridRow(
    rowId,
    target.checked ? [...lama, colId] : lama.filter((x) => x !== colId),
  );
}

function onDateTimeInput(event: Event) {
  const target = event.target as HTMLInputElement;
  emit("update:modelValue", target.value || undefined);
}

const FILE_EXT_TO_KIND: Record<string, FileKind> = {
  jpg: "image",
  jpeg: "image",
  png: "image",
  webp: "image",
  avif: "image",
  pdf: "pdf",
  docx: "document",
  xlsx: "spreadsheet",
  pptx: "presentation",
};

const FILE_MIME_TO_KIND: Record<string, FileKind> = {
  "image/jpeg": "image",
  "image/jpg": "image",
  "image/png": "image",
  "image/webp": "image",
  "image/avif": "image",
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "spreadsheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "presentation",
};

function detectClientFileKind(file: File): FileKind | "heic" | null {
  const lowerName = file.name.toLowerCase();
  const ext = lowerName.includes(".") ? lowerName.split(".").pop() ?? "" : "";
  const mime = (file.type || "").toLowerCase();
  if (ext === "heic" || ext === "heif" || mime === "image/heic" || mime === "image/heif") {
    return "heic";
  }
  if (mime && FILE_MIME_TO_KIND[mime]) return FILE_MIME_TO_KIND[mime];
  if (ext && FILE_EXT_TO_KIND[ext]) return FILE_EXT_TO_KIND[ext];
  return null;
}

async function compressLargeImageIfNeeded(file: File, maxTargetBytes: number): Promise<File> {
  if (
    typeof document === "undefined" ||
    file.size <= Math.min(maxTargetBytes, 1_800_000) ||
    !["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type.toLowerCase())
  ) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Gagal membaca gambar"));
        el.src = objectUrl;
      });
      const maxDim = 1920;
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      const ratio = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
      const dstW = Math.max(1, Math.round(srcW * ratio));
      const dstH = Math.max(1, Math.round(srcH * ratio));

      const canvas = document.createElement("canvas");
      canvas.width = dstW;
      canvas.height = dstH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, dstW, dstH);
      ctx.drawImage(img, 0, 0, dstW, dstH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82),
      );
      if (!blob || blob.size === 0 || blob.size >= file.size) return file;

      const baseName = file.name.replace(/\.[^.]+$/, "") || "foto";
      return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

function removeFileItem(item: DisplayFileItem) {
  clientFileWarning.value = null;
  if (item.kind === "kept") {
    emit(
      "update:keptFiles",
      props.keptFiles.filter((k) => k.id !== item.keptId),
    );
    return;
  }
  emit(
    "update:files",
    props.files.filter((_, i) => i !== item.newIndex),
  );
}

async function onFilesSelected(event: Event) {
  if (props.question.kind !== "file_upload") return;
  const target = event.target as HTMLInputElement;
  const dipilih = Array.from(target.files ?? []);
  target.value = "";
  if (dipilih.length === 0) return;

  clientFileWarning.value = null;
  const remainingSlots = Math.max(0, props.question.maxFiles - props.keptFiles.length - props.files.length);
  if (remainingSlots === 0) {
    clientFileWarning.value = `Maksimal ${props.question.maxFiles} berkas untuk pertanyaan ini.`;
    return;
  }

  const maxPerFileBytes = props.question.maxSizeMb * 1024 * 1024;
  let runningBytes =
    props.totalOtherFileBytes +
    props.files.reduce((sum, f) => sum + f.size, 0) +
    props.keptFiles.reduce((sum, f) => sum + f.size, 0);

  const diterima: File[] = [];
  const warnings: string[] = [];

  compressingFile.value = true;
  try {
    for (const rawFile of dipilih.slice(0, remainingSlots)) {
      const detected = detectClientFileKind(rawFile);
      if (detected === "heic") {
        warnings.push(
          `Format foto iPhone (.heic/.heif) pada "${rawFile.name}" belum didukung. Ubah ke JPG atau ambil tangkapan layar foto tersebut.`,
        );
        continue;
      }
      if (!detected || !props.question.accept.includes(detected)) {
        warnings.push(`Jenis berkas "${rawFile.name}" tidak diizinkan untuk pertanyaan ini.`);
        continue;
      }

      const processed =
        detected === "image"
          ? await compressLargeImageIfNeeded(rawFile, maxPerFileBytes)
          : rawFile;

      if (processed.size > maxPerFileBytes) {
        warnings.push(
          `"${processed.name}" melebihi batas ${props.question.maxSizeMb} MB per berkas (${formatUkuran(processed.size)}).`,
        );
        continue;
      }
      if (runningBytes + processed.size > FORM_LIMITS.submissionFilesMaxBytes) {
        const capMb = FORM_LIMITS.submissionFilesMaxBytes / (1024 * 1024);
        warnings.push(
          `Total seluruh berkas formulir melebihi batas ${capMb} MB per kiriman. Perkecil atau kurangi berkas Anda.`,
        );
        continue;
      }

      runningBytes += processed.size;
      diterima.push(processed);
    }
  } finally {
    compressingFile.value = false;
  }

  if (dipilih.length > remainingSlots) {
    warnings.push(`Hanya ${props.question.maxFiles} berkas pertama yang dapat dilampirkan.`);
  }
  if (warnings.length > 0) {
    clientFileWarning.value = warnings[0] ?? null;
  }
  if (diterima.length > 0) {
    emit("update:files", [...props.files, ...diterima]);
  }
}
</script>

<template>
  <!-- short_text -->
  <div v-if="question.kind === 'short_text'">
    <label :for="id" :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </label>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <input
      :id="id"
      :type="shortTextMeta.type"
      :inputmode="shortTextMeta.inputMode"
      :autocomplete="shortTextMeta.autoComplete"
      :maxlength="shortTextMeta.maxLength"
      :value="stringValue"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="describedBy"
      :aria-required="question.required || undefined"
      :disabled="disabled"
      :class="cn(kelasKontrol(error), 'mt-3')"
      @input="onShortTextInput"
    >
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </div>

  <!-- paragraph -->
  <div v-else-if="question.kind === 'paragraph'">
    <label :for="id" :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </label>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <textarea
      :id="id"
      rows="4"
      :maxlength="question.maxLength ?? 5000"
      :value="stringValue"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="describedBy"
      :aria-required="question.required || undefined"
      :disabled="disabled"
      :class="cn(kelasKontrol(error), 'mt-3 min-h-28 resize-y leading-relaxed')"
      @input="onParagraphInput"
    />
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </div>

  <!-- multiple_choice -->
  <fieldset v-else-if="question.kind === 'multiple_choice'" :aria-describedby="describedBy">
    <legend :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </legend>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <div class="mt-3">
      <div class="grid gap-2">
        <FormulirPilihanBaris
          v-for="o in question.options"
          :key="o.id"
          type="radio"
          :name="`${id}-opsi`"
          :label="o.label"
          :checked="mcSelected === o.id"
          :disabled="disabled"
          @change="emit('update:modelValue', { c: o.id })"
        />
        <FormulirPilihanLainnya
          v-if="question.other"
          type="radio"
          :name="`${id}-opsi`"
          :checked="mcSelected === '__other'"
          :text="mcOtherText"
          :disabled="disabled"
          @check="emit('update:modelValue', { other: mcOtherText })"
          @text="(t) => emit('update:modelValue', { other: t })"
        />
        <button
          v-if="!question.required && mcSelected"
          type="button"
          :disabled="disabled"
          class="pressable justify-self-start rounded-full px-3 py-1.5 text-sm text-navy-600 underline-offset-4 hover:text-navy-950 hover:underline"
          @click="emit('update:modelValue', undefined)"
        >
          Hapus pilihan
        </button>
      </div>
    </div>
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </fieldset>

  <!-- checkboxes -->
  <fieldset v-else-if="question.kind === 'checkboxes'" :aria-describedby="describedBy">
    <legend :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </legend>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <div class="mt-3">
      <div class="grid gap-2">
        <FormulirPilihanBaris
          v-for="o in question.options"
          :key="o.id"
          type="checkbox"
          :label="o.label"
          :checked="cbSelectedSet.has(o.id)"
          :disabled="disabled"
          @change="(cek) => toggleCheckboxOption(o.id, cek)"
        />
        <FormulirPilihanLainnya
          v-if="question.other"
          type="checkbox"
          :checked="cbOtherActive"
          :text="cbRecord.other ?? ''"
          :disabled="disabled"
          @check="(cek) => updateCheckboxes(cbSelectedSet, cek ? (cbRecord.other ?? '') : undefined)"
          @text="(t) => updateCheckboxes(cbSelectedSet, t)"
        />
      </div>
    </div>
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </fieldset>

  <!-- dropdown -->
  <div v-else-if="question.kind === 'dropdown'">
    <label :for="id" :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </label>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <div class="relative mt-3">
      <select
        :id="id"
        :value="dropdownValue"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="describedBy"
        :aria-required="question.required || undefined"
        :disabled="disabled"
        :class="cn(kelasKontrol(error), 'cursor-pointer appearance-none pr-11')"
        @change="onDropdownChange"
      >
        <option value="">Pilih&hellip;</option>
        <option v-for="o in question.options" :key="o.id" :value="o.id">
          {{ o.label }}
        </option>
      </select>
      <UiIcon
        name="chevron-down"
        class="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-navy-500"
      />
    </div>
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </div>

  <!-- linear_scale -->
  <fieldset v-else-if="question.kind === 'linear_scale'" :aria-describedby="describedBy">
    <legend :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </legend>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <div class="mt-3">
      <div class="flex flex-wrap gap-2">
        <label v-for="n in scaleNumbers" :key="n" class="relative">
          <input
            type="radio"
            :name="`${id}-skala`"
            :value="n"
            :checked="modelValue === n"
            :disabled="disabled"
            class="peer sr-only"
            @change="emit('update:modelValue', n)"
          >
          <span
            class="pressable grid size-11 cursor-pointer place-items-center rounded-full border border-navy-200 bg-white text-sm font-medium tabular-nums text-navy-800 hover:border-navy-300 peer-checked:border-navy-950 peer-checked:bg-navy-950 peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-gold-200"
          >
            {{ n }}
          </span>
        </label>
      </div>
      <div
        v-if="question.minLabel || question.maxLabel"
        class="mt-2 flex justify-between gap-4 text-xs text-navy-600"
      >
        <span>{{ question.min }} = {{ question.minLabel ?? "-" }}</span>
        <span class="text-right">{{ question.max }} = {{ question.maxLabel ?? "-" }}</span>
      </div>
    </div>
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </fieldset>

  <!-- mc_grid / checkbox_grid -->
  <fieldset
    v-else-if="question.kind === 'mc_grid' || question.kind === 'checkbox_grid'"
    :aria-describedby="describedBy"
  >
    <legend :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </legend>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <div class="mt-3">
      <div class="overflow-x-auto rounded-2xl border border-navy-200/80">
        <table class="w-full min-w-max border-collapse text-sm">
          <thead>
            <tr class="bg-navy-50">
              <th
                scope="col"
                class="sticky left-0 bg-navy-50 px-3 py-2.5 text-left font-medium text-navy-600"
              >
                <span class="sr-only">Baris</span>
              </th>
              <th
                v-for="c in question.columns"
                :key="c.id"
                scope="col"
                class="px-3 py-2.5 text-center font-medium text-navy-800"
              >
                {{ c.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in question.rows" :key="r.id" class="border-t border-navy-100">
              <th
                scope="row"
                class="sticky left-0 bg-white px-3 py-2 text-left font-medium text-navy-950"
              >
                {{ r.label }}
              </th>
              <td v-for="c in question.columns" :key="c.id" class="px-3 py-1 text-center">
                <label class="inline-grid size-11 cursor-pointer place-items-center">
                  <input
                    :type="question.kind === 'checkbox_grid' ? 'checkbox' : 'radio'"
                    :name="`${id}-${r.id}`"
                    :checked="isGridCellChecked(r.id, c.id, question.kind === 'checkbox_grid')"
                    :disabled="disabled"
                    :aria-label="`${r.label}: ${c.label}`"
                    class="size-5 cursor-pointer accent-navy-950"
                    @change="(e) => onGridCellChange(r.id, c.id, question.kind === 'checkbox_grid', e)"
                  >
                </label>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </fieldset>

  <!-- date / time -->
  <div v-else-if="question.kind === 'date' || question.kind === 'time'">
    <label :for="id" :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </label>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <input
      :id="id"
      :type="question.kind"
      :min="question.kind === 'date' ? question.min : undefined"
      :max="question.kind === 'date' ? question.max : undefined"
      :value="stringValue"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="describedBy"
      :aria-required="question.required || undefined"
      :disabled="disabled"
      :class="cn(kelasKontrol(error), 'mt-3 sm:max-w-xs')"
      @input="onDateTimeInput"
    >
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </div>

  <!-- file_upload -->
  <fieldset v-else-if="question.kind === 'file_upload'" :aria-describedby="describedBy">
    <legend :class="kelasJudul">
      <span class="[overflow-wrap:anywhere]">{{ question.title }}</span>
      <template v-if="question.required">
        <span aria-hidden="true" class="ml-1 text-danger-600">*</span>
        <span class="sr-only"> (wajib)</span>
      </template>
    </legend>
    <p
      v-if="question.description"
      :id="idDesk"
      class="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-600"
    >
      {{ question.description }}
    </p>
    <div class="mt-3">
      <div class="space-y-2.5">
        <div
          v-for="f in displayFiles"
          :key="f.key"
          class="flex items-center gap-3 rounded-2xl border border-navy-200/80 bg-white px-4 py-2.5"
        >
          <UiIcon name="file" class="size-5 shrink-0 text-navy-500" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium text-navy-950">{{ f.name }}</span>
            <span class="block text-xs text-navy-500">{{ formatUkuran(f.size) }}</span>
          </span>
          <button
            type="button"
            :disabled="disabled"
            class="pressable grid size-10 shrink-0 place-items-center rounded-full text-navy-600 hover:bg-navy-50 hover:text-navy-950"
            @click="removeFileItem(f)"
          >
            <UiIcon name="close" class="size-4" />
            <span class="sr-only">Hapus berkas {{ f.name }}</span>
          </button>
        </div>

        <label
          v-if="!fileLimitReached"
          class="pressable flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-navy-300 bg-white px-4 py-3 text-sm font-medium text-navy-800 hover:border-navy-400 hover:bg-navy-50 has-focus-visible:ring-4 has-focus-visible:ring-gold-200"
        >
          <input
            type="file"
            :accept="acceptAttribute(question.accept)"
            :multiple="question.maxFiles - totalFileCount > 1"
            :disabled="disabled || compressingFile"
            :aria-describedby="describedBy"
            class="sr-only"
            @change="onFilesSelected"
          >
          {{ compressingFile ? "Memproses & mengompres berkas..." : "Pilih berkas" }}
        </label>

        <p class="text-xs leading-relaxed text-navy-500">
          {{ question.accept.map((k) => FILE_KIND_LABEL[k]).join(", ") }} &middot; maks.
          {{ question.maxFiles }} berkas &middot; {{ question.maxSizeMb }} MB per berkas &middot;
          maks. {{ FORM_LIMITS.submissionFilesMaxBytes / (1024 * 1024) }} MB total formulir
        </p>

        <p
          v-if="clientFileWarning"
          role="alert"
          class="flex items-start gap-1.5 text-sm font-medium text-danger-700"
        >
          <UiIcon name="alert" class="mt-px size-4 shrink-0" />
          <span>{{ clientFileWarning }}</span>
        </p>
      </div>
    </div>
    <p
      v-if="error"
      :id="idErr"
      role="alert"
      class="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700"
    >
      <UiIcon name="alert" class="mt-px size-4 shrink-0" />
      <span>{{ error }}</span>
    </p>
  </fieldset>
</template>
