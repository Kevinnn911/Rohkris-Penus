<!-- File: app/components/admin/respons/ResponsIndividu.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { FormEmailStatus } from "#shared/types/db";
import {
  allQuestions,
  type FormDefinition,
  type Question,
  type StoredAnswers,
} from "#shared/types/forms";
import { kelasTombolBulat } from "#shared/utils/admin-button-classes";
import { formatJam, formatTanggal } from "#shared/utils/date";
import { readCollectiveFromAnswers, toWhatsappChatUrl } from "#shared/utils/forms/collective";
import { answerToText, gridRows, type FileInfo } from "#shared/utils/forms/display";
import { formatUkuran } from "#shared/utils/forms/file-ui";
import { readSchoolFromAnswers } from "#shared/utils/forms/school-quota";

type Berkas = {
  id: string;
  questionId: string;
  name: string;
  size: number;
  mime: string;
};

const LABEL_EMAIL: Record<FormEmailStatus, string | null> = {
  none: null,
  pending: "Salinan email sedang dikirim",
  sent: "Salinan email terkirim",
  failed: "Salinan email gagal dikirim",
};

const props = defineProps<{
  eventId: string;
  nomor: number;
  total: number;
  hrefSebelum: string | null;
  hrefSesudah: string | null;
  definition: FormDefinition;
  versionDefinition: FormDefinition | null;
  response: {
    id: string;
    email: string | null;
    submittedAt: string;
    editedAt: string | null;
    editCount: number;
    emailStatus: FormEmailStatus;
    answers: StoredAnswers;
  };
  files: Berkas[];
}>();

const daftar = computed<Array<{ q: Question; dihapus: boolean }>>(() => {
  const sekarang = allQuestions(props.definition);
  const dikenal = new Set(sekarang.map((q) => q.id));
  const lama = props.versionDefinition
    ? allQuestions(props.versionDefinition).filter((q) => !dikenal.has(q.id))
    : [];
  return [
    ...sekarang.map((q) => ({ q, dihapus: false })),
    ...lama
      .filter((q) => props.response.answers[q.id] !== undefined)
      .map((q) => ({ q, dihapus: true })),
  ];
});

const petaBerkas = computed<ReadonlyMap<string, FileInfo>>(
  () => new Map(props.files.map((f) => [f.id, { id: f.id, name: f.name }])),
);

const statusEmail = computed(() => LABEL_EMAIL[props.response.emailStatus]);
const selectedSchool = computed(() => readSchoolFromAnswers(props.response.answers));
const collective = computed(() => readCollectiveFromAnswers(props.response.answers));
const waUrl = computed(() =>
  collective.value ? toWhatsappChatUrl(collective.value.repPhone) : null,
);

function filesForQuestion(questionId: string): Berkas[] {
  return props.files.filter((f) => f.questionId === questionId);
}

function isGridAnswer(
  q: Question,
  v: unknown,
): q is Extract<Question, { kind: "mc_grid" | "checkbox_grid" }> {
  return (
    (q.kind === "mc_grid" || q.kind === "checkbox_grid") &&
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v)
  );
}

function formatAnswerText(q: Question): string {
  const v = props.response.answers[q.id];
  return answerToText(q, v, {
    previous: props.versionDefinition,
    files: petaBerkas.value,
  });
}
</script>

<template>
  <article class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-card border border-navy-200/80 bg-white px-4 py-3 sm:px-5">
      <div class="flex items-center gap-1.5">
        <NuxtLink
          v-if="props.hrefSebelum"
          :to="props.hrefSebelum"
          :class="kelasTombolBulat('secondary')"
        >
          <UiIcon name="chevron-left" />
          <span class="sr-only">Respons sebelumnya</span>
        </NuxtLink>
        <span
          v-else
          aria-hidden="true"
          :class="`${kelasTombolBulat('secondary')} opacity-40`"
        >
          <UiIcon name="chevron-left" />
        </span>

        <p class="px-2 text-sm tabular-nums text-navy-800">
          <span class="font-semibold text-navy-950">{{ props.nomor }}</span> dari {{ props.total }}
        </p>

        <NuxtLink
          v-if="props.hrefSesudah"
          :to="props.hrefSesudah"
          :class="kelasTombolBulat('secondary')"
        >
          <UiIcon name="chevron-right" />
          <span class="sr-only">Respons berikutnya</span>
        </NuxtLink>
        <span
          v-else
          aria-hidden="true"
          :class="`${kelasTombolBulat('secondary')} opacity-40`"
        >
          <UiIcon name="chevron-right" />
        </span>
      </div>

      <slot name="aksi" />
    </div>

    <div class="rounded-card border border-navy-200/80 bg-white p-5 sm:p-6">
      <dl class="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-navy-500">Dikirim</dt>
          <dd class="font-medium text-navy-950">
            {{ formatTanggal(props.response.submittedAt) }}, {{ formatJam(props.response.submittedAt) }}
          </dd>
        </div>

        <div v-if="props.response.email" class="min-w-0">
          <dt class="text-navy-500">Email</dt>
          <dd class="truncate font-medium text-navy-950">
            <a :href="`mailto:${props.response.email}`" class="underline-offset-4 hover:underline">
              {{ props.response.email }}
            </a>
          </dd>
        </div>

        <div v-if="selectedSchool" class="min-w-0">
          <dt class="text-navy-500">Asal Sekolah</dt>
          <dd class="font-semibold text-navy-950 [overflow-wrap:anywhere]">
            {{ selectedSchool.name }}
          </dd>
        </div>

        <div v-if="props.response.editedAt">
          <dt class="text-navy-500">Terakhir diubah peserta</dt>
          <dd class="font-medium text-navy-950">
            {{ formatTanggal(props.response.editedAt) }}, {{ formatJam(props.response.editedAt) }} ({{ props.response.editCount }}x)
          </dd>
        </div>

        <div v-if="statusEmail">
          <dt class="text-navy-500">Email konfirmasi</dt>
          <dd
            :class="
              props.response.emailStatus === 'failed'
                ? 'font-medium text-danger-700'
                : 'font-medium text-navy-950'
            "
          >
            {{ statusEmail }}
          </dd>
        </div>
      </dl>
    </div>

    <div
      v-if="collective"
      class="rounded-card border border-navy-200/80 bg-white p-5 sm:p-6"
    >
      <div class="flex flex-wrap items-start justify-between gap-3 border-b border-navy-100 pb-4">
        <div>
          <p class="text-xs font-bold tracking-wider text-navy-500 uppercase">
            Perwakilan Pendaftar (PJ)
          </p>
          <p class="mt-1 text-base font-bold text-navy-950">{{ collective.repName }}</p>
          <p class="text-sm text-navy-700">
            No. WhatsApp: <span class="font-medium text-navy-950">{{ collective.repPhone }}</span>
            {{ collective.repOrg ? ` | ${collective.repOrg}` : "" }}
          </p>
        </div>
        <a
          v-if="waUrl"
          :href="waUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex min-h-9 items-center rounded-full border border-sage-700/30 bg-sage-100/70 px-3.5 text-xs font-semibold text-sage-700 transition-colors hover:bg-sage-100"
        >
          Hubungi WA Perwakilan
        </a>
      </div>

      <div class="mt-4">
        <p class="text-xs font-bold tracking-wider text-navy-500 uppercase">
          Daftar Peserta Terdaftar ({{ collective.participants.length }} Orang)
        </p>
        <ol class="mt-2.5 grid gap-2 sm:grid-cols-2">
          <li
            v-for="(p, idx) in collective.participants"
            :key="`${idx}-${p.name}`"
            class="flex items-baseline gap-2.5 rounded-xl border border-navy-100 bg-navy-50/60 px-3 py-2 text-sm"
          >
            <span class="font-mono text-xs font-bold text-navy-500">{{ idx + 1 }}.</span>
            <span class="min-w-0 flex-1">
              <span class="font-semibold text-navy-950 [overflow-wrap:anywhere]">{{ p.name }}</span>
              <span v-if="p.note" class="ml-1.5 text-xs text-navy-600">({{ p.note }})</span>
            </span>
          </li>
        </ol>
      </div>
    </div>

    <div class="divide-y divide-navy-100 rounded-card border border-navy-200/80 bg-white px-5 sm:px-6">
      <div v-for="entry in daftar" :key="entry.q.id" class="py-4">
        <p class="text-sm font-medium text-navy-600 [overflow-wrap:anywhere]">
          {{ entry.q.title }}
          <span v-if="entry.dihapus" class="ml-2 text-xs font-normal text-navy-500">
            (pertanyaan dihapus)
          </span>
        </p>
        <div class="mt-1.5 text-md text-navy-950">
          <span v-if="props.response.answers[entry.q.id] === undefined" class="text-navy-400">
            -
          </span>

          <ul v-else-if="entry.q.kind === 'file_upload'" class="space-y-2">
            <li
              v-for="f in filesForQuestion(entry.q.id)"
              :key="f.id"
              class="flex items-center gap-3 rounded-2xl bg-navy-50 px-3 py-2"
            >
              <UiIcon name="file" class="size-5 shrink-0 text-navy-500" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">{{ f.name }}</span>
                <span class="block text-xs text-navy-500">{{ formatUkuran(f.size) }}</span>
              </span>
              <a
                :href="`/admin/kegiatan/${props.eventId}/respons/berkas/${f.id}`"
                :class="kelasTombolBulat('secondary')"
              >
                <UiIcon name="download" />
                <span class="sr-only">Unduh {{ f.name }}</span>
              </a>
            </li>
          </ul>

          <dl
            v-else-if="isGridAnswer(entry.q, props.response.answers[entry.q.id])"
            class="space-y-1 text-sm"
          >
            <div
              v-for="[baris, kolom] in gridRows(
                entry.q,
                props.response.answers[entry.q.id] as Record<string, unknown>,
              )"
              :key="baris"
              class="flex gap-2"
            >
              <dt class="text-navy-600">{{ baris }}:</dt>
              <dd class="font-medium">{{ kolom }}</dd>
            </div>
          </dl>

          <p v-else class="whitespace-pre-line [overflow-wrap:anywhere]">
            <template v-if="formatAnswerText(entry.q)">
              {{ formatAnswerText(entry.q) }}
            </template>
            <span v-else class="text-navy-400">-</span>
          </p>
        </div>
      </div>
    </div>
  </article>
</template>
