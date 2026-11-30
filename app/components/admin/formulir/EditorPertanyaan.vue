<!-- File: app/components/admin/formulir/EditorPertanyaan.vue -->
<script setup lang="ts">
import { computed, useId } from "vue";

import {
  FILE_KINDS,
  type FileKind,
  type FormItem,
  type FormOption,
  type FormSection,
  type FormTarget,
  type GridLine,
  type Question,
  type QuestionKind,
  type ShortTextValidation,
} from "#shared/types/forms";
import { cn } from "#shared/utils/cn";
import {
  kelasInputBuilder,
  kelasTombolIkonBuilder,
} from "#shared/utils/forms/builder-classes";
import { QUESTION_KIND_LABEL } from "#shared/utils/forms/display";
import { FILE_KIND_LABEL } from "#shared/utils/forms/file-ui";
import { newFormId } from "#shared/utils/forms/ids";

const props = defineProps<{
  item: FormItem;
  nomor: number;
  sections: FormSection[];
  sectionIndex: number;
  typeLocked: boolean;
  issues: string[];
  canMoveUp: boolean;
  canMoveDown: boolean;
}>();

const emit = defineEmits<{
  change: [item: FormItem];
  changeKind: [kind: QuestionKind];
  move: [dir: -1 | 1];
  duplicate: [];
  remove: [];
}>();

const uid = useId();

const URUTAN_TIPE: QuestionKind[] = [
  "short_text",
  "paragraph",
  "multiple_choice",
  "checkboxes",
  "dropdown",
  "linear_scale",
  "mc_grid",
  "checkbox_grid",
  "date",
  "time",
  "file_upload",
];

const SCALE_MIN_OPTIONS = [0, 1] as const;
const SCALE_MAX_OPTIONS = [2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const FILE_MAX_COUNT_OPTIONS = [1, 2, 3] as const;
const FILE_MAX_SIZE_OPTIONS = [1, 2, 3, 4, 5] as const;

const labelHeader = computed(() =>
  props.item.kind === "text" ? "Judul & deskripsi" : `Pertanyaan ${props.nomor}`,
);

const question = computed<Question | null>(() =>
  props.item.kind === "text" ? null : props.item,
);

const adaBagianLain = computed(() => props.sections.length > 1);

const forwardSections = computed(() =>
  props.sections
    .map((s, idx) => ({ section: s, index: idx }))
    .filter((entry) => entry.index > props.sectionIndex),
);

function emitItemPatch(patch: Partial<FormItem>): void {
  emit("change", { ...props.item, ...patch } as FormItem);
}

function handleTitleInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  emitItemPatch({ title: target.value });
}

function handleDescriptionInput(event: Event): void {
  const target = event.target as HTMLTextAreaElement;
  emitItemPatch({ description: target.value || undefined });
}

function handleKindChange(event: Event): void {
  const target = event.target as HTMLSelectElement;
  emit("changeKind", target.value as QuestionKind);
}

function handleRequiredChange(event: Event): void {
  if (props.item.kind === "text") return;
  const target = event.target as HTMLInputElement;
  emit("change", { ...props.item, required: target.checked });
}

function parseOptionalNumber(raw: string): number | undefined {
  if (raw === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function handleShortTextValidationType(event: Event): void {
  if (props.item.kind !== "short_text") return;
  const t = (event.target as HTMLSelectElement).value;
  let validation: ShortTextValidation | undefined;
  if (t === "email") validation = { type: "email" };
  else if (t === "phone") validation = { type: "phone" };
  else if (t === "number") validation = { type: "number" };
  else if (t === "length") validation = { type: "length" };
  emit("change", { ...props.item, validation });
}

function updateShortTextNumericBound(field: "min" | "max", raw: string): void {
  if (props.item.kind !== "short_text") return;
  const v = props.item.validation;
  if (!v || (v.type !== "number" && v.type !== "length")) return;
  emit("change", {
    ...props.item,
    validation: { ...v, [field]: parseOptionalNumber(raw) },
  });
}

function toggleShortTextInteger(checked: boolean): void {
  if (props.item.kind !== "short_text") return;
  const v = props.item.validation;
  if (!v || v.type !== "number") return;
  emit("change", {
    ...props.item,
    validation: { ...v, integer: checked || undefined },
  });
}

function updateOption(idx: number, nextOption: FormOption): void {
  const q = question.value;
  if (!q || !("options" in q)) return;
  const options = q.options.map((o, k) => (k === idx ? nextOption : o));
  emit("change", { ...q, options } as Question);
}

function removeOption(idx: number): void {
  const q = question.value;
  if (!q || !("options" in q) || q.options.length <= 1) return;
  const options = q.options.filter((_, k) => k !== idx);
  emit("change", { ...q, options } as Question);
}

function addOption(): void {
  const q = question.value;
  if (!q || !("options" in q) || q.options.length >= 50) return;
  const options: FormOption[] = [
    ...q.options,
    { id: newFormId(), label: `Opsi ${q.options.length + 1}` },
  ];
  emit("change", { ...q, options } as Question);
}

function setOptionGoTo(idx: number, targetValue: string): void {
  const q = question.value;
  if (!q || !("options" in q)) return;
  const current = q.options[idx];
  if (!current) return;
  const goTo: FormTarget | undefined = targetValue === "" ? undefined : targetValue;
  updateOption(idx, { ...current, goTo });
}

function setOtherEnabled(enabled: boolean): void {
  const q = question.value;
  if (!q || (q.kind !== "multiple_choice" && q.kind !== "checkboxes")) return;
  if (enabled) {
    emit("change", { ...q, other: true } as Question);
  } else {
    emit("change", {
      ...q,
      other: false,
      ...(q.kind === "multiple_choice" ? { otherGoTo: undefined } : {}),
    } as Question);
  }
}

function setOtherGoTo(targetValue: string): void {
  if (props.item.kind !== "multiple_choice") return;
  const otherGoTo: FormTarget | undefined = targetValue === "" ? undefined : targetValue;
  emit("change", { ...props.item, otherGoTo });
}

function setBranching(enabled: boolean): void {
  const q = question.value;
  if (!q || (q.kind !== "multiple_choice" && q.kind !== "dropdown")) return;
  if (enabled) {
    emit("change", { ...q, branching: true } as Question);
  } else {
    emit("change", {
      ...q,
      branching: false,
      options: q.options.map(({ id, label }) => ({ id, label })),
      ...(q.kind === "multiple_choice" ? { otherGoTo: undefined } : {}),
    } as Question);
  }
}

function updateGridLine(axis: "rows" | "columns", idx: number, label: string): void {
  const q = question.value;
  if (!q || (q.kind !== "mc_grid" && q.kind !== "checkbox_grid")) return;
  const list = q[axis].map((item, k) => (k === idx ? { ...item, label } : item));
  emit("change", { ...q, [axis]: list });
}

function removeGridLine(axis: "rows" | "columns", idx: number): void {
  const q = question.value;
  if (!q || (q.kind !== "mc_grid" && q.kind !== "checkbox_grid")) return;
  if (q[axis].length <= 1) return;
  const list = q[axis].filter((_, k) => k !== idx);
  emit("change", { ...q, [axis]: list });
}

function addGridLine(axis: "rows" | "columns"): void {
  const q = question.value;
  if (!q || (q.kind !== "mc_grid" && q.kind !== "checkbox_grid")) return;
  if (q[axis].length >= 20) return;
  const prefix = axis === "rows" ? "Baris" : "Kolom";
  const nextLine: GridLine = { id: newFormId(), label: `${prefix} ${q[axis].length + 1}` };
  emit("change", { ...q, [axis]: [...q[axis], nextLine] });
}

function toggleFileKind(kind: FileKind, checked: boolean): void {
  if (props.item.kind !== "file_upload") return;
  const nextAccept = checked
    ? [...props.item.accept, kind]
    : props.item.accept.filter((x) => x !== kind);
  emit("change", { ...props.item, accept: nextAccept });
}
function handleRemoveClick(): void {
  if (
    props.typeLocked &&
    !window.confirm(
      "Pertanyaan ini sudah memiliki respons peserta. Hapus dari formulir aktif? Jawaban lama tetap tersimpan pada riwayat respons.",
    )
  ) {
    return;
  }
  emit("remove");
}
</script>

<template>
  <div
    :class="
      cn(
        'rounded-card border bg-white p-4 sm:p-5',
        props.issues.length > 0 ? 'border-danger-500/60' : 'border-navy-200/80',
      )
    "
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs font-medium uppercase tracking-wide text-navy-500">{{ labelHeader }}</p>
      <div class="flex items-center gap-0.5">
        <button
          type="button"
          :disabled="!props.canMoveUp"
          :class="kelasTombolIkonBuilder"
          @click="emit('move', -1)"
        >
          <UiIcon name="chevron-up" class="size-4" />
          <span class="sr-only">Pindah ke atas</span>
        </button>
        <button
          type="button"
          :disabled="!props.canMoveDown"
          :class="kelasTombolIkonBuilder"
          @click="emit('move', 1)"
        >
          <UiIcon name="chevron-down" class="size-4" />
          <span class="sr-only">Pindah ke bawah</span>
        </button>
        <button
          type="button"
          :class="kelasTombolIkonBuilder"
          @click="emit('duplicate')"
        >
          <UiIcon name="copy" class="size-4" />
          <span class="sr-only">Duplikat</span>
        </button>
        <button
          type="button"
          :class="cn(kelasTombolIkonBuilder, 'hover:bg-danger-50 hover:text-danger-700')"
          @click="handleRemoveClick"
        >
          <UiIcon name="trash" class="size-4" />
          <span class="sr-only">Hapus</span>
        </button>
      </div>
    </div>

    <div class="mt-3 grid gap-3 sm:grid-cols-[1fr_14rem]">
      <div>
        <label :for="`${uid}-judul`" class="sr-only">
          {{ props.item.kind === "text" ? "Judul" : "Teks pertanyaan" }}
        </label>
        <input
          :id="`${uid}-judul`"
          :value="props.item.title"
          maxlength="500"
          :placeholder="props.item.kind === 'text' ? 'Judul' : 'Tulis pertanyaan'"
          :class="cn(kelasInputBuilder, 'font-medium')"
          @input="handleTitleInput"
        >
      </div>
      <div v-if="props.item.kind !== 'text'">
        <label :for="`${uid}-tipe`" class="sr-only">Jenis pertanyaan</label>
        <div class="relative">
          <select
            :id="`${uid}-tipe`"
            :value="props.item.kind"
            :disabled="props.typeLocked"
            :title="props.typeLocked ? 'Jenis tidak bisa diubah karena sudah ada respons.' : undefined"
            :class="cn(kelasInputBuilder, 'cursor-pointer appearance-none pr-10')"
            @change="handleKindChange"
          >
            <option v-for="k in URUTAN_TIPE" :key="k" :value="k">
              {{ QUESTION_KIND_LABEL[k] }}
            </option>
          </select>
          <UiIcon
            name="chevron-down"
            class="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-navy-500"
          />
        </div>
      </div>
    </div>

    <label :for="`${uid}-desk`" class="sr-only">Deskripsi</label>
    <textarea
      :id="`${uid}-desk`"
      :value="props.item.description ?? ''"
      maxlength="2000"
      :rows="props.item.description ? 2 : 1"
      placeholder="Deskripsi (opsional)"
      :class="cn(kelasInputBuilder, 'mt-3 min-h-11 resize-y text-sm')"
      @input="handleDescriptionInput"
    />

    <!-- Konfigurasi khusus tipe pertanyaan -->
    <div v-if="question" class="mt-4">
      <!-- Short Text -->
      <div v-if="question.kind === 'short_text'" class="grid gap-3 sm:grid-cols-[14rem_1fr]">
        <div class="relative">
          <label :for="`${uid}-val`" class="mb-1 block text-xs font-medium text-navy-600">
            Validasi
          </label>
          <select
            :id="`${uid}-val`"
            :value="question.validation?.type ?? ''"
            :class="cn(kelasInputBuilder, 'cursor-pointer appearance-none pr-10 text-sm')"
            @change="handleShortTextValidationType"
          >
            <option value="">Tanpa validasi</option>
            <option value="email">Alamat email</option>
            <option value="phone">Nomor telepon</option>
            <option value="number">Angka</option>
            <option value="length">Panjang teks</option>
          </select>
        </div>
        <div
          v-if="question.validation?.type === 'number' || question.validation?.type === 'length'"
          class="grid grid-cols-2 gap-3"
        >
          <div>
            <label :for="`${uid}-val-min`" class="mb-1 block text-xs font-medium text-navy-600">
              Minimal
            </label>
            <input
              :id="`${uid}-val-min`"
              type="number"
              inputmode="numeric"
              :value="question.validation.min ?? ''"
              :class="cn(kelasInputBuilder, 'text-sm')"
              @input="updateShortTextNumericBound('min', ($event.target as HTMLInputElement).value)"
            >
          </div>
          <div>
            <label :for="`${uid}-val-max`" class="mb-1 block text-xs font-medium text-navy-600">
              Maksimal
            </label>
            <input
              :id="`${uid}-val-max`"
              type="number"
              inputmode="numeric"
              :value="question.validation.max ?? ''"
              :class="cn(kelasInputBuilder, 'text-sm')"
              @input="updateShortTextNumericBound('max', ($event.target as HTMLInputElement).value)"
            >
          </div>
          <label
            v-if="question.validation.type === 'number'"
            class="col-span-2 flex items-center gap-2 text-sm text-navy-800"
          >
            <input
              type="checkbox"
              :checked="Boolean(question.validation.integer)"
              class="size-4 accent-navy-950"
              @change="toggleShortTextInteger(($event.target as HTMLInputElement).checked)"
            >
            Hanya bilangan bulat
          </label>
        </div>
      </div>

      <!-- Paragraph -->
      <div v-else-if="question.kind === 'paragraph'" class="grid max-w-md grid-cols-2 gap-3">
        <div>
          <label :for="`${uid}-p-min`" class="mb-1 block text-xs font-medium text-navy-600">
            Panjang minimal
          </label>
          <input
            :id="`${uid}-p-min`"
            type="number"
            inputmode="numeric"
            :value="question.minLength ?? ''"
            :class="cn(kelasInputBuilder, 'text-sm')"
            @input="
              emit('change', {
                ...question,
                minLength: parseOptionalNumber(($event.target as HTMLInputElement).value),
              })
            "
          >
        </div>
        <div>
          <label :for="`${uid}-p-max`" class="mb-1 block text-xs font-medium text-navy-600">
            Panjang maksimal
          </label>
          <input
            :id="`${uid}-p-max`"
            type="number"
            inputmode="numeric"
            :value="question.maxLength ?? ''"
            :class="cn(kelasInputBuilder, 'text-sm')"
            @input="
              emit('change', {
                ...question,
                maxLength: parseOptionalNumber(($event.target as HTMLInputElement).value),
              })
            "
          >
        </div>
      </div>

      <!-- Multiple Choice / Dropdown / Checkboxes -->
      <div
        v-else-if="
          question.kind === 'multiple_choice' ||
          question.kind === 'dropdown' ||
          question.kind === 'checkboxes'
        "
        class="space-y-3"
      >
        <div class="space-y-2">
          <div
            v-for="(opt, idx) in question.options"
            :key="opt.id"
            class="flex flex-wrap items-center gap-2"
          >
            <span aria-hidden="true" class="grid w-6 shrink-0 place-items-center text-navy-400">
              <span v-if="question.kind === 'dropdown'" class="text-sm tabular-nums">
                {{ idx + 1 }}.
              </span>
              <span
                v-else
                :class="
                  cn(
                    'size-4 border-2 border-navy-300',
                    question.kind === 'multiple_choice' ? 'rounded-full' : 'rounded',
                  )
                "
              />
            </span>
            <input
              :value="opt.label"
              maxlength="300"
              :aria-label="`Opsi ${idx + 1}`"
              :class="cn(kelasInputBuilder, 'min-h-10 min-w-0 flex-1 py-2 text-sm')"
              @input="updateOption(idx, { ...opt, label: ($event.target as HTMLInputElement).value })"
            >
            <div
              v-if="question.kind !== 'checkboxes' && question.branching"
              class="w-full pl-8 sm:w-60 sm:pl-0"
            >
              <div class="relative">
                <select
                  :aria-label="`Tujuan bila memilih ${opt.label}`"
                  :value="opt.goTo ?? ''"
                  :class="cn(kelasInputBuilder, 'min-h-10 cursor-pointer appearance-none py-2 pr-9 text-sm')"
                  @change="setOptionGoTo(idx, ($event.target as HTMLSelectElement).value)"
                >
                  <option value="">Lanjut ke bagian berikutnya</option>
                  <option
                    v-for="entry in forwardSections"
                    :key="entry.section.id"
                    :value="entry.section.id"
                  >
                    Ke bagian {{ entry.index + 1 }}{{ entry.section.title ? `: ${entry.section.title}` : "" }}
                  </option>
                  <option value="submit">Kirim formulir</option>
                </select>
                <UiIcon
                  name="chevron-down"
                  class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-navy-500"
                />
              </div>
            </div>
            <button
              type="button"
              :disabled="question.options.length <= 1"
              :class="kelasTombolIkonBuilder"
              @click="removeOption(idx)"
            >
              <UiIcon name="close" class="size-4" />
              <span class="sr-only">Hapus opsi {{ idx + 1 }}</span>
            </button>
          </div>
          <button
            type="button"
            :disabled="question.options.length >= 50"
            class="pressable ml-8 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50 hover:text-navy-950"
            @click="addOption"
          >
            <UiIcon name="plus" class="size-4" />
            Tambah opsi
          </button>
        </div>

        <template v-if="question.kind !== 'dropdown'">
          <div v-if="question.other" class="flex flex-wrap items-center gap-2 pl-8">
            <span class="text-sm text-navy-600">Lainnya: (isian bebas)</span>
            <div
              v-if="question.kind === 'multiple_choice' && question.branching"
              class="min-w-56"
            >
              <div class="relative">
                <select
                  aria-label="Tujuan bila memilih Lainnya"
                  :value="question.otherGoTo ?? ''"
                  :class="cn(kelasInputBuilder, 'min-h-10 cursor-pointer appearance-none py-2 pr-9 text-sm')"
                  @change="setOtherGoTo(($event.target as HTMLSelectElement).value)"
                >
                  <option value="">Lanjut ke bagian berikutnya</option>
                  <option
                    v-for="entry in forwardSections"
                    :key="entry.section.id"
                    :value="entry.section.id"
                  >
                    Ke bagian {{ entry.index + 1 }}{{ entry.section.title ? `: ${entry.section.title}` : "" }}
                  </option>
                  <option value="submit">Kirim formulir</option>
                </select>
                <UiIcon
                  name="chevron-down"
                  class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-navy-500"
                />
              </div>
            </div>
            <button
              type="button"
              :class="kelasTombolIkonBuilder"
              @click="setOtherEnabled(false)"
            >
              <UiIcon name="close" class="size-4" />
              <span class="sr-only">Hapus opsi Lainnya</span>
            </button>
          </div>
          <button
            v-else
            type="button"
            class="pressable ml-8 rounded-full px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50 hover:text-navy-950"
            @click="setOtherEnabled(true)"
          >
            + Tambah &ldquo;Lainnya&rdquo;
          </button>
        </template>

        <div v-if="question.kind === 'checkboxes'" class="grid max-w-md grid-cols-2 gap-3 pt-1">
          <div>
            <label :for="`${uid}-cb-min`" class="mb-1 block text-xs font-medium text-navy-600">
              Pilih minimal
            </label>
            <input
              :id="`${uid}-cb-min`"
              type="number"
              inputmode="numeric"
              :value="question.minSelected ?? ''"
              :class="cn(kelasInputBuilder, 'text-sm')"
              @input="
                emit('change', {
                  ...question,
                  minSelected: parseOptionalNumber(($event.target as HTMLInputElement).value),
                })
              "
            >
          </div>
          <div>
            <label :for="`${uid}-cb-max`" class="mb-1 block text-xs font-medium text-navy-600">
              Pilih maksimal
            </label>
            <input
              :id="`${uid}-cb-max`"
              type="number"
              inputmode="numeric"
              :value="question.maxSelected ?? ''"
              :class="cn(kelasInputBuilder, 'text-sm')"
              @input="
                emit('change', {
                  ...question,
                  maxSelected: parseOptionalNumber(($event.target as HTMLInputElement).value),
                })
              "
            >
          </div>
        </div>

        <label
          v-if="question.kind !== 'checkboxes' && adaBagianLain"
          class="flex items-start gap-2.5 rounded-xl bg-navy-50 px-3.5 py-3 text-sm text-navy-800"
        >
          <input
            type="checkbox"
            :checked="question.branching"
            class="mt-0.5 size-4 accent-navy-950"
            @change="setBranching(($event.target as HTMLInputElement).checked)"
          >
          <span>
            <span class="font-medium text-navy-950">Lompat ke bagian berdasarkan jawaban</span>
            <span class="block text-xs text-navy-600">
              Hanya bisa melompat ke bagian sesudahnya atau langsung kirim. Satu pertanyaan per bagian.
            </span>
          </span>
        </label>
      </div>

      <!-- Linear Scale -->
      <div v-else-if="question.kind === 'linear_scale'" class="grid gap-3 sm:grid-cols-2">
        <div class="flex items-end gap-2">
          <div>
            <label :for="`${uid}-scale-min`" class="mb-1 block text-xs font-medium text-navy-600">
              Dari
            </label>
            <div class="relative">
              <select
                :id="`${uid}-scale-min`"
                :value="question.min"
                :class="cn(kelasInputBuilder, 'w-24 cursor-pointer appearance-none pr-8 text-sm')"
                @change="
                  emit('change', {
                    ...question,
                    min: Number(($event.target as HTMLSelectElement).value) as 0 | 1,
                  })
                "
              >
                <option v-for="n in SCALE_MIN_OPTIONS" :key="n" :value="n">{{ n }}</option>
              </select>
              <UiIcon
                name="chevron-down"
                class="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-navy-500"
              />
            </div>
          </div>
          <span class="pb-3 text-sm text-navy-500">sampai</span>
          <div>
            <label :for="`${uid}-scale-max`" class="mb-1 block text-xs font-medium text-navy-600">
              Sampai
            </label>
            <div class="relative">
              <select
                :id="`${uid}-scale-max`"
                :value="question.max"
                :class="cn(kelasInputBuilder, 'w-24 cursor-pointer appearance-none pr-8 text-sm')"
                @change="
                  emit('change', {
                    ...question,
                    max: Number(($event.target as HTMLSelectElement).value),
                  })
                "
              >
                <option v-for="n in SCALE_MAX_OPTIONS" :key="n" :value="n">{{ n }}</option>
              </select>
              <UiIcon
                name="chevron-down"
                class="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-navy-500"
              />
            </div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label :for="`${uid}-scale-min-lbl`" class="mb-1 block text-xs font-medium text-navy-600">
              Label {{ question.min }}
            </label>
            <input
              :id="`${uid}-scale-min-lbl`"
              :value="question.minLabel ?? ''"
              maxlength="100"
              placeholder="Opsional"
              :class="cn(kelasInputBuilder, 'text-sm')"
              @input="
                emit('change', {
                  ...question,
                  minLabel: ($event.target as HTMLInputElement).value || undefined,
                })
              "
            >
          </div>
          <div>
            <label :for="`${uid}-scale-max-lbl`" class="mb-1 block text-xs font-medium text-navy-600">
              Label {{ question.max }}
            </label>
            <input
              :id="`${uid}-scale-max-lbl`"
              :value="question.maxLabel ?? ''"
              maxlength="100"
              placeholder="Opsional"
              :class="cn(kelasInputBuilder, 'text-sm')"
              @input="
                emit('change', {
                  ...question,
                  maxLabel: ($event.target as HTMLInputElement).value || undefined,
                })
              "
            >
          </div>
        </div>
      </div>

      <!-- MC Grid & Checkbox Grid -->
      <div
        v-else-if="question.kind === 'mc_grid' || question.kind === 'checkbox_grid'"
        class="grid gap-5 sm:grid-cols-2"
      >
        <div>
          <p class="mb-2 text-xs font-medium text-navy-600">Baris</p>
          <div class="space-y-2">
            <div v-for="(g, idx) in question.rows" :key="g.id" class="flex items-center gap-2">
              <span class="w-5 shrink-0 text-right text-sm tabular-nums text-navy-400">
                {{ idx + 1 }}.
              </span>
              <input
                :value="g.label"
                maxlength="300"
                :aria-label="`Baris ${idx + 1}`"
                :class="cn(kelasInputBuilder, 'min-h-10 min-w-0 flex-1 py-2 text-sm')"
                @input="updateGridLine('rows', idx, ($event.target as HTMLInputElement).value)"
              >
              <button
                type="button"
                :disabled="question.rows.length <= 1"
                :class="kelasTombolIkonBuilder"
                @click="removeGridLine('rows', idx)"
              >
                <UiIcon name="close" class="size-4" />
                <span class="sr-only">Hapus baris {{ idx + 1 }}</span>
              </button>
            </div>
            <button
              type="button"
              :disabled="question.rows.length >= 20"
              class="pressable ml-6 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50 hover:text-navy-950"
              @click="addGridLine('rows')"
            >
              <UiIcon name="plus" class="size-4" />
              Tambah baris
            </button>
          </div>
        </div>

        <div>
          <p class="mb-2 text-xs font-medium text-navy-600">Kolom</p>
          <div class="space-y-2">
            <div v-for="(g, idx) in question.columns" :key="g.id" class="flex items-center gap-2">
              <span class="w-5 shrink-0 text-right text-sm tabular-nums text-navy-400">
                {{ idx + 1 }}.
              </span>
              <input
                :value="g.label"
                maxlength="300"
                :aria-label="`Kolom ${idx + 1}`"
                :class="cn(kelasInputBuilder, 'min-h-10 min-w-0 flex-1 py-2 text-sm')"
                @input="updateGridLine('columns', idx, ($event.target as HTMLInputElement).value)"
              >
              <button
                type="button"
                :disabled="question.columns.length <= 1"
                :class="kelasTombolIkonBuilder"
                @click="removeGridLine('columns', idx)"
              >
                <UiIcon name="close" class="size-4" />
                <span class="sr-only">Hapus kolom {{ idx + 1 }}</span>
              </button>
            </div>
            <button
              type="button"
              :disabled="question.columns.length >= 20"
              class="pressable ml-6 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50 hover:text-navy-950"
              @click="addGridLine('columns')"
            >
              <UiIcon name="plus" class="size-4" />
              Tambah kolom
            </button>
          </div>
        </div>
      </div>

      <!-- Date -->
      <div v-else-if="question.kind === 'date'" class="grid max-w-md grid-cols-2 gap-3">
        <div>
          <label :for="`${uid}-min`" class="mb-1 block text-xs font-medium text-navy-600">
            Paling awal
          </label>
          <input
            :id="`${uid}-min`"
            type="date"
            :value="question.min ?? ''"
            :class="cn(kelasInputBuilder, 'text-sm')"
            @input="
              emit('change', {
                ...question,
                min: ($event.target as HTMLInputElement).value || undefined,
              })
            "
          >
        </div>
        <div>
          <label :for="`${uid}-max`" class="mb-1 block text-xs font-medium text-navy-600">
            Paling akhir
          </label>
          <input
            :id="`${uid}-max`"
            type="date"
            :value="question.max ?? ''"
            :class="cn(kelasInputBuilder, 'text-sm')"
            @input="
              emit('change', {
                ...question,
                max: ($event.target as HTMLInputElement).value || undefined,
              })
            "
          >
        </div>
      </div>

      <!-- File Upload -->
      <div v-else-if="question.kind === 'file_upload'" class="space-y-3">
        <fieldset>
          <legend class="mb-2 text-xs font-medium text-navy-600">
            Jenis berkas yang diizinkan
          </legend>
          <div class="flex flex-wrap gap-2">
            <label
              v-for="k in FILE_KINDS"
              :key="k"
              class="flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-navy-200 bg-white px-3.5 text-sm text-navy-800 has-checked:border-navy-950 has-checked:bg-gold-50"
            >
              <input
                type="checkbox"
                :checked="question.accept.includes(k)"
                class="size-4 accent-navy-950"
                @change="toggleFileKind(k, ($event.target as HTMLInputElement).checked)"
              >
              {{ FILE_KIND_LABEL[k] }}
            </label>
          </div>
        </fieldset>
        <div class="flex flex-wrap gap-3">
          <div>
            <label :for="`${uid}-max-files`" class="mb-1 block text-xs font-medium text-navy-600">
              Maks. berkas
            </label>
            <div class="relative">
              <select
                :id="`${uid}-max-files`"
                :value="question.maxFiles"
                :class="cn(kelasInputBuilder, 'w-24 cursor-pointer appearance-none pr-8 text-sm')"
                @change="
                  emit('change', {
                    ...question,
                    maxFiles: Number(($event.target as HTMLSelectElement).value),
                  })
                "
              >
                <option v-for="n in FILE_MAX_COUNT_OPTIONS" :key="n" :value="n">{{ n }}</option>
              </select>
              <UiIcon
                name="chevron-down"
                class="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-navy-500"
              />
            </div>
          </div>
          <div>
            <label :for="`${uid}-max-size`" class="mb-1 block text-xs font-medium text-navy-600">
              Maks. MB per berkas
            </label>
            <div class="relative">
              <select
                :id="`${uid}-max-size`"
                :value="question.maxSizeMb"
                :class="cn(kelasInputBuilder, 'w-24 cursor-pointer appearance-none pr-8 text-sm')"
                @change="
                  emit('change', {
                    ...question,
                    maxSizeMb: Number(($event.target as HTMLSelectElement).value),
                  })
                "
              >
                <option v-for="n in FILE_MAX_SIZE_OPTIONS" :key="n" :value="n">{{ n }}</option>
              </select>
              <UiIcon
                name="chevron-down"
                class="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-navy-500"
              />
            </div>
          </div>
        </div>
        <p class="text-xs leading-relaxed text-navy-500">
          Total semua berkas dalam satu kiriman dibatasi 5 MB. Berkas tersimpan privat dan hanya bisa diunduh admin.
        </p>
      </div>
    </div>

    <ul
      v-if="props.issues.length > 0"
      role="alert"
      class="mt-3 space-y-1 text-sm font-medium text-danger-700"
    >
      <li v-for="(msg, i) in props.issues" :key="i">{{ msg }}</li>
    </ul>

    <div
      v-if="props.item.kind !== 'text'"
      class="mt-4 flex items-center justify-end border-t border-navy-100 pt-3"
    >
      <label class="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-navy-800">
        Wajib diisi
        <input
          type="checkbox"
          :checked="props.item.required"
          class="size-5 cursor-pointer accent-navy-950"
          @change="handleRequiredChange"
        >
      </label>
    </div>
  </div>
</template>
