<!-- File: app/components/admin/respons/RingkasanRespons.vue -->
<script setup lang="ts">
import { QUESTION_KIND_LABEL } from "#shared/utils/forms/display";
import type { SchoolResponseSummary } from "#shared/utils/forms/school-quota";
import type { QuestionSummary } from "#shared/utils/forms/summary";

const props = withDefaults(
  defineProps<{
    summaries: QuestionSummary[];
    schoolSummaries?: SchoolResponseSummary[];
    total: number;
  }>(),
  {
    schoolSummaries: () => [],
  },
);

function schoolPercent(s: SchoolResponseSummary): number {
  if (s.quota !== null && s.quota > 0) {
    return Math.min(100, Math.round((s.used / s.quota) * 100));
  }
  const totalUsed = props.schoolSummaries.reduce((acc, item) => acc + item.used, 0);
  return totalUsed > 0 ? Math.round((s.used / totalUsed) * 100) : 0;
}

function persen(n: number, dari: number): number {
  return dari > 0 ? Math.round((n / dari) * 100) : 0;
}

function formatMean(mean: number): string {
  return mean.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}
</script>

<template>
  <p
    v-if="props.summaries.length === 0 && props.schoolSummaries.length === 0"
    class="text-sm text-navy-600"
  >
    Formulir ini belum berisi pertanyaan.
  </p>

  <div v-else class="space-y-5">
    <section
      v-if="props.schoolSummaries.length > 0"
      class="rounded-card border border-navy-200/80 bg-white p-5 sm:p-6"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 class="text-md font-semibold text-navy-950">
          Rekap Pendaftar per Sekolah
        </h2>
        <p class="text-xs text-navy-500">
          {{ props.schoolSummaries.length }} sekolah
        </p>
      </div>

      <ul class="mt-4 space-y-3">
        <li
          v-for="sch in props.schoolSummaries"
          :key="sch.id"
          class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_9.5rem]"
        >
          <span class="flex min-w-0 items-center gap-1.5 text-sm font-medium text-navy-900">
            <span class="truncate" :title="sch.name">{{ sch.name }}</span>
            <span
              v-if="sch.removed"
              class="shrink-0 rounded-full bg-navy-100 px-2 py-0.5 text-[10px] font-medium text-navy-600"
            >
              dihapus
            </span>
            <span
              v-else-if="sch.remaining !== null && sch.remaining <= 0"
              class="shrink-0 rounded-full bg-danger-50 px-2 py-0.5 text-[10px] font-bold text-danger-700"
            >
              Penuh
            </span>
          </span>
          <span
            class="order-3 col-span-2 h-2.5 overflow-hidden rounded-full bg-navy-100 sm:order-none sm:col-span-1"
            aria-hidden="true"
          >
            <span
              :class="
                sch.remaining !== null && sch.remaining <= 0
                  ? 'block h-full rounded-full bg-danger-600'
                  : 'block h-full rounded-full bg-navy-800'
              "
              :style="{ width: `${schoolPercent(sch)}%` }"
            />
          </span>
          <span class="text-right text-sm tabular-nums text-navy-950">
            <template v-if="sch.quota !== null">
              <strong>{{ sch.used }}</strong> / {{ sch.quota }}
              <span class="text-xs text-navy-500">(sisa {{ sch.remaining ?? 0 }})</span>
            </template>
            <template v-else>
              <strong>{{ sch.used }}</strong> peserta
            </template>
          </span>
        </li>
      </ul>
    </section>

    <section
      v-for="s in props.summaries"
      :key="s.question.id"
      class="rounded-card border border-navy-200/80 bg-white p-5 sm:p-6"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 class="text-md font-semibold text-navy-950 [overflow-wrap:anywhere]">
          {{ s.question.title }}
        </h2>
        <p class="text-xs text-navy-500">
          {{ QUESTION_KIND_LABEL[s.question.kind] }} &middot; {{ s.answered }} dari {{ props.total }} menjawab
        </p>
      </div>

      <div class="mt-4">
        <p v-if="s.answered === 0" class="text-sm text-navy-500">Belum ada jawaban.</p>

        <!-- Choice & Scale -->
        <div v-else-if="s.kind === 'choice' || s.kind === 'scale'" class="space-y-3">
          <p v-if="s.kind === 'scale' && s.mean !== null" class="text-sm text-navy-600">
            Rata-rata
            <strong class="tabular-nums text-navy-950">{{ formatMean(s.mean) }}</strong>
          </p>

          <ul class="space-y-2.5">
            <li
              v-for="c in s.counts"
              :key="c.id"
              class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_5.5rem]"
            >
              <span class="truncate text-sm text-navy-800" :title="c.label">
                {{ c.label }}
              </span>
              <span
                class="order-3 col-span-2 h-2.5 overflow-hidden rounded-full bg-navy-100 sm:order-none sm:col-span-1"
                aria-hidden="true"
              >
                <span
                  class="block h-full rounded-full bg-navy-800"
                  :style="{ width: `${persen(c.count, s.answered)}%` }"
                />
              </span>
              <span class="text-right text-sm tabular-nums text-navy-950">
                {{ c.count }}
                <span class="text-navy-500">({{ persen(c.count, s.answered) }}%)</span>
              </span>
            </li>
          </ul>

          <details
            v-if="s.kind === 'choice' && s.other.length > 0"
            class="rounded-2xl bg-navy-50 px-4 py-3 text-sm"
          >
            <summary class="cursor-pointer font-medium text-navy-800">
              Isian &ldquo;Lainnya&rdquo; ({{ s.other.length }})
            </summary>
            <ul class="mt-2 space-y-1 text-navy-700">
              <li v-for="(t, i) in s.other" :key="i" class="[overflow-wrap:anywhere]">
                {{ t }}
              </li>
            </ul>
          </details>
        </div>

        <!-- Grid -->
        <div
          v-else-if="s.kind === 'grid'"
          class="overflow-x-auto rounded-2xl border border-navy-200/80"
        >
          <table class="w-full min-w-max text-sm">
            <caption class="sr-only">Jumlah jawaban per baris dan kolom</caption>
            <thead class="bg-navy-50">
              <tr>
                <th scope="col" class="px-3 py-2 text-left font-medium text-navy-600">
                  Baris
                </th>
                <th
                  v-for="c in s.columns"
                  :key="c.id"
                  scope="col"
                  class="px-3 py-2 text-center font-medium text-navy-800"
                >
                  {{ c.label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in s.rows" :key="r.id" class="border-t border-navy-100">
                <th scope="row" class="px-3 py-2 text-left font-medium text-navy-950">
                  {{ r.label }}
                </th>
                <td
                  v-for="(n, i) in r.counts"
                  :key="i"
                  class="px-3 py-2 text-center tabular-nums text-navy-800"
                >
                  {{ n }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- File -->
        <p v-else-if="s.kind === 'file'" class="text-sm text-navy-700">
          {{ s.files }} berkas diunggah oleh {{ s.answered }} responden. Unduh berkas lewat tab &ldquo;Per respons&rdquo;.
        </p>

        <!-- Text -->
        <div v-else>
          <ul class="max-h-80 divide-y divide-navy-100 overflow-y-auto rounded-2xl bg-navy-50 px-4">
            <li
              v-for="(t, i) in s.latest"
              :key="i"
              class="whitespace-pre-line py-2.5 text-sm text-navy-800 [overflow-wrap:anywhere]"
            >
              {{ t }}
            </li>
          </ul>
          <p v-if="s.answered > s.latest.length" class="mt-2 text-xs text-navy-500">
            Menampilkan {{ s.latest.length }} jawaban terbaru. Unduh CSV untuk melihat semuanya.
          </p>
        </div>
      </div>
    </section>
  </div>
</template>
