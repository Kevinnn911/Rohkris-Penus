<!-- File: app/components/admin/respons/RingkasanRespons.vue -->
<script setup lang="ts">
import { QUESTION_KIND_LABEL } from "#shared/utils/forms/display";
import type { QuestionSummary } from "#shared/utils/forms/summary";

const props = defineProps<{
  summaries: QuestionSummary[];
  total: number;
}>();

function persen(n: number, dari: number): number {
  return dari > 0 ? Math.round((n / dari) * 100) : 0;
}

function formatMean(mean: number): string {
  return mean.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}
</script>

<template>
  <p v-if="props.summaries.length === 0" class="text-sm text-navy-600">
    Formulir ini belum berisi pertanyaan.
  </p>

  <div v-else class="space-y-5">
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
