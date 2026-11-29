<!-- File: app/components/admin/tiket/GaleriDesainTiket.vue -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import type { BadgeTone } from "#shared/types/ui";
import { cn } from "#shared/utils/cn";
import {
  normalizeTicketDesign,
  TICKET_DESIGNS,
  type TicketDesignId,
  type TicketDesignMeta,
} from "#shared/utils/tickets/designs";

export type EventUntukDesainTiket = {
  id: string;
  title: string;
  slug: string;
  category: string;
  status: "draft" | "published" | "archived" | "cancelled";
  registration_mode: "external" | "internal";
  ticket_design?: string | null;
};

type PreviewMode = "single" | "group";

const STATUS_LABEL: Record<EventUntukDesainTiket["status"], string> = {
  published: "Terbit",
  draft: "Draft",
  archived: "Arsip",
  cancelled: "Dibatalkan",
};

const props = defineProps<{
  events: EventUntukDesainTiket[];
}>();

const emit = defineEmits<{
  applied: [];
}>();

const events = ref<EventUntukDesainTiket[]>([...props.events]);
watch(
  () => props.events,
  (next) => {
    events.value = [...next];
  },
);

const globalMode = ref<PreviewMode>("single");
const selectedEventByDesign = ref<Record<string, string>>({
  classic: props.events[0]?.id ?? "",
  natal: props.events[0]?.id ?? "",
});

const zoomDesign = ref<{
  design: TicketDesignMeta;
  mode: PreviewMode;
} | null>(null);

const pending = ref(false);
const notif = ref<{ ok: boolean; message: string } | null>(null);

let overflowAwal = "";

function onModalKeyDown(e: KeyboardEvent): void {
  if (e.key === "Escape") {
    zoomDesign.value = null;
  }
}

watch(zoomDesign, (current) => {
  if (!import.meta.client) return;
  if (current) {
    overflowAwal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onModalKeyDown);
  } else {
    window.removeEventListener("keydown", onModalKeyDown);
    document.body.style.overflow = overflowAwal;
  }
});

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  if (zoomDesign.value) {
    window.removeEventListener("keydown", onModalKeyDown);
    document.body.style.overflow = overflowAwal;
  }
});

const eventsByDesign = computed(() => {
  const map: Record<TicketDesignId, EventUntukDesainTiket[]> = {
    classic: [],
    natal: [],
  };
  for (const ev of events.value) {
    const d = normalizeTicketDesign(ev.ticket_design);
    map[d].push(ev);
  }
  return map;
});

function badgeToneForStatus(status: EventUntukDesainTiket["status"]): BadgeTone {
  if (status === "published") return "success";
  if (status === "draft") return "warning";
  return "neutral";
}

function previewUrlFor(designId: string, mode: PreviewMode): string {
  return `/admin/desain-tiket/preview?design=${encodeURIComponent(designId)}&mode=${mode}&v=16`;
}

function downloadUrlFor(designId: string, mode: PreviewMode): string {
  return `/admin/desain-tiket/preview?design=${encodeURIComponent(designId)}&mode=${mode}&download=1&v=16`;
}

async function handleApplyDesign(designId: TicketDesignId): Promise<void> {
  const targetEventId = selectedEventByDesign.value[designId] ?? "";
  if (!targetEventId) {
    notif.value = { ok: false, message: "Pilih kegiatan terlebih dahulu dari daftar pilihan." };
    return;
  }

  notif.value = null;
  pending.value = true;
  try {
    const res = await $fetch<AdminActionResult>(
      `/api/admin/events/${encodeURIComponent(targetEventId)}/ticket-design`,
      {
        method: "PATCH",
        body: { ticketDesign: designId },
      },
    );
    notif.value = { ok: res.ok, message: res.message };
    if (res.ok) {
      events.value = events.value.map((ev) =>
        ev.id === targetEventId ? { ...ev, ticket_design: designId } : ev,
      );
      emit("applied");
    }
  } catch {
    notif.value = { ok: false, message: "Gagal menerapkan desain tiket. Silakan coba lagi." };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="space-y-8">
    <!-- Bilah Mode Pratinjau & Ringkasan Katalog -->
    <div class="flex flex-col gap-4 rounded-2xl border border-navy-200/80 bg-white p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div class="space-y-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-gold-200 px-3 py-1 text-xs font-extrabold tracking-wider text-navy-950 uppercase">
            <UiIcon name="ticket" class="size-3.5" />
            {{ TICKET_DESIGNS.length }} Desain Tersimpan
          </span>
          <span class="text-xs font-medium text-navy-500">
            Resolusi Cetak 1800 x 1012 px (16:9)
          </span>
        </div>
        <p class="text-sm leading-relaxed text-navy-600">
          Seluruh desain E-Tiket yang pernah dibuat di dalam kode tersimpan permanen di sini. Anda
          dapat melihat pratinjau ukuran asli, mengunduh sampel PNG, atau menerapkannya langsung ke
          kegiatan mana pun tanpa harus mendesain ulang.
        </p>
      </div>

      <div class="flex shrink-0 flex-col gap-1.5 sm:items-end">
        <span class="text-[11px] font-bold tracking-wider text-navy-500 uppercase">
          Mode Pratinjau Kartu
        </span>
        <div
          role="group"
          aria-label="Mode pratinjau desain tiket"
          class="inline-flex rounded-full bg-navy-100/80 p-1 ring-1 ring-inset ring-navy-200"
        >
          <button
            type="button"
            :class="
              cn(
                'pressable inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors',
                globalMode === 'single'
                  ? 'bg-navy-950 text-white shadow-sm'
                  : 'text-navy-700 hover:text-navy-950',
              )
            "
            @click="globalMode = 'single'"
          >
            <UiIcon name="ticket" class="size-3.5" />
            Tiket Individu
          </button>
          <button
            type="button"
            :class="
              cn(
                'pressable inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors',
                globalMode === 'group'
                  ? 'bg-navy-950 text-white shadow-sm'
                  : 'text-navy-700 hover:text-navy-950',
              )
            "
            @click="globalMode = 'group'"
          >
            <UiIcon name="users" class="size-3.5" />
            Rombongan (6 Peserta)
          </button>
        </div>
      </div>
    </div>

    <!-- Notifikasi Status Penerapan -->
    <div
      v-if="notif"
      :role="notif.ok ? 'status' : 'alert'"
      :class="
        cn(
          'flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm font-medium',
          notif.ok
            ? 'border-sage-300 bg-sage-100 text-sage-700'
            : 'border-danger-600/20 bg-danger-50 text-danger-700',
        )
      "
    >
      <div class="flex items-center gap-2.5">
        <UiIcon
          :name="notif.ok ? 'check' : 'alert'"
          :class="cn('size-4 shrink-0', notif.ok && 'text-sage-700')"
        />
        <span>{{ notif.message }}</span>
      </div>
      <button
        type="button"
        class="text-xs font-semibold underline underline-offset-4"
        @click="notif = null"
      >
        Tutup
      </button>
    </div>

    <!-- Daftar Katalog Desain Tiket -->
    <div class="space-y-8">
      <article
        v-for="design in TICKET_DESIGNS"
        :key="design.id"
        class="overflow-hidden rounded-3xl border border-navy-200/90 bg-white shadow-soft"
      >
        <!-- Kepala Kartu Desain -->
        <div class="flex flex-col gap-4 border-b border-navy-100 bg-ivory-50/70 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-7">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-2.5">
              <h2 class="text-xl font-bold text-navy-950">{{ design.name }}</h2>
              <span class="rounded-full bg-navy-950 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-gold-200 uppercase">
                {{ design.badge }}
              </span>
              <code class="rounded-md bg-navy-100 px-2 py-0.5 font-mono text-xs font-semibold text-navy-700">
                ID: {{ design.id }}
              </code>
            </div>
            <p class="max-w-3xl text-sm leading-relaxed text-navy-600">
              {{ design.description }}
            </p>
          </div>

          <!-- Palet Warna & Aksi Sampel -->
          <div class="flex shrink-0 flex-wrap items-center gap-2.5">
            <div
              class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-inset ring-navy-200"
              title="Palet warna utama desain tiket"
            >
              <span
                aria-hidden="true"
                class="size-4 rounded-full ring-1 ring-navy-950/20"
                :style="{ backgroundColor: design.swatches.primary }"
              />
              <span
                aria-hidden="true"
                class="size-4 rounded-full ring-1 ring-navy-950/20"
                :style="{ backgroundColor: design.swatches.accent }"
              />
              <span
                aria-hidden="true"
                class="size-4 rounded-full ring-1 ring-navy-950/20"
                :style="{ backgroundColor: design.swatches.stub }"
              />
              <span class="ml-1 text-xs font-semibold text-navy-700">
                {{ design.shortLabel }}
              </span>
            </div>

            <button
              type="button"
              class="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-900 ring-1 ring-inset ring-navy-300 hover:bg-navy-50"
              @click="zoomDesign = { design, mode: globalMode }"
            >
              <UiIcon name="eye" class="size-3.5" />
              Perbesar
            </button>

            <a
              :href="downloadUrlFor(design.id, globalMode)"
              download
              class="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-navy-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <UiIcon name="ticket" class="size-3.5" />
              Unduh Sampel PNG
            </a>
          </div>
        </div>

        <!-- Kanvas Pratinjau PNG Asli 1800px -->
        <div class="bg-navy-950/5 p-4 sm:p-7">
          <div class="mx-auto max-w-4xl">
            <button
              type="button"
              class="group relative block w-full overflow-hidden rounded-2xl focus:ring-4 focus:ring-gold-300 focus:outline-none"
              title="Klik untuk memperbesar pratinjau tiket"
              @click="zoomDesign = { design, mode: globalMode }"
            >
              <img
                :key="`${design.id}-${globalMode}`"
                :src="previewUrlFor(design.id, globalMode)"
                :alt="`Pratinjau ${design.name} (${globalMode === 'group' ? 'Rombongan' : 'Individu'})`"
                width="1800"
                height="1012"
                class="block h-auto w-full select-none drop-shadow-[0_14px_28px_rgba(14,22,40,0.18)] transition-transform duration-200 group-hover:scale-[1.005]"
              >
            </button>
          </div>
        </div>

        <!-- Kaki Kartu: Daftar Kegiatan Pemakai & Tombol Terapkan Cepat -->
        <div class="grid gap-6 border-t border-navy-100 bg-white px-5 py-5 sm:px-7 lg:grid-cols-12 lg:items-center">
          <div class="space-y-2 lg:col-span-7">
            <p class="text-xs font-bold tracking-wider text-navy-500 uppercase">
              Kegiatan yang Memakai Desain Ini ({{ (eventsByDesign[design.id] ?? []).length }})
            </p>
            <p v-if="(eventsByDesign[design.id] ?? []).length === 0" class="text-sm text-navy-500">
              Belum ada kegiatan yang menggunakan desain ini.
            </p>
            <div v-else class="flex flex-wrap gap-2">
              <div
                v-for="ev in eventsByDesign[design.id]"
                :key="ev.id"
                class="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-ivory-50 px-3 py-1.5 text-xs"
              >
                <NuxtLink
                  :to="`/admin/kegiatan/${ev.id}`"
                  class="font-semibold text-navy-950 hover:underline"
                >
                  {{ ev.title }}
                </NuxtLink>
                <UiBadge :tone="badgeToneForStatus(ev.status)">
                  {{ STATUS_LABEL[ev.status] }}
                </UiBadge>
                <NuxtLink
                  v-if="ev.registration_mode === 'internal'"
                  :to="`/admin/kegiatan/${ev.id}/formulir`"
                  class="inline-flex items-center gap-0.5 font-medium text-navy-600 hover:text-navy-950"
                  title="Buka pengaturan formulir kegiatan"
                >
                  Formulir
                  <UiIcon name="arrow-up-right" class="size-3" />
                </NuxtLink>
              </div>
            </div>
          </div>

          <div class="rounded-2xl border border-navy-200/80 bg-ivory-50/80 p-4 lg:col-span-5">
            <label
              :for="`pilih-kegiatan-${design.id}`"
              class="block text-xs font-bold tracking-wider text-navy-800 uppercase"
            >
              Terapkan Langsung ke Kegiatan
            </label>
            <p v-if="events.length === 0" class="mt-1.5 text-xs text-navy-500">
              Belum ada kegiatan. Buat kegiatan terlebih dahulu di menu Kegiatan.
            </p>
            <div v-else class="mt-2 flex flex-col gap-2 sm:flex-row">
              <select
                :id="`pilih-kegiatan-${design.id}`"
                v-model="selectedEventByDesign[design.id]"
                class="min-h-10 min-w-0 flex-1 rounded-full border border-navy-200 bg-white px-3.5 text-xs font-medium text-navy-950 focus:border-navy-950 focus:ring-2 focus:ring-gold-200 focus:outline-none"
              >
                <option v-for="ev in events" :key="ev.id" :value="ev.id">
                  {{ ev.title }} ({{ STATUS_LABEL[ev.status] }}{{
                    normalizeTicketDesign(ev.ticket_design) === design.id
                      ? " - Sedang dipakai"
                      : ""
                  }})
                </option>
              </select>
              <UiButton
                type="button"
                size="sm"
                :disabled="pending || !selectedEventByDesign[design.id]"
                class="shrink-0"
                @click="handleApplyDesign(design.id)"
              >
                <UiIcon name="check" class="size-3.5" />
                Gunakan Desain Ini
              </UiButton>
            </div>
          </div>
        </div>
      </article>
    </div>

    <!-- Catatan Panduan Penambahan Desain Kustom Baru -->
    <div class="rounded-2xl border border-navy-200/80 bg-white p-5 sm:p-6">
      <h3 class="text-base font-bold text-navy-950">
        Cara Kerja Penyimpanan Desain Tiket Kustom
      </h3>
      <p class="mt-1 text-sm leading-relaxed text-navy-600">
        Setiap kali Anda meminta pembuatan desain E-Tiket baru untuk acara mendatang (seperti Paskah,
        Retreat, Ibadah Padang, atau Natal tahun berikutnya), desain baru tersebut akan ditambahkan ke
        registri kode tanpa menghapus desain yang sudah ada. Anda juga dapat memilih desain tiket
        kapan saja melalui menu <strong>Kegiatan &rarr; Edit Kegiatan &rarr; Pilih Desain Tiket</strong>
        maupun di <strong>Tab Formulir &rarr; Pengaturan E-Tiket</strong>.
      </p>
    </div>

    <!-- Modal Layar Penuh Pratinjau Tiket -->
    <Teleport to="body">
      <div
        v-if="zoomDesign"
        role="dialog"
        aria-modal="true"
        :aria-label="`Pratinjau penuh ${zoomDesign.design.name}`"
        class="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm"
        @click="$event.target === $event.currentTarget && (zoomDesign = null)"
      >
        <div class="relative max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-ivory-100 p-5 shadow-2xl sm:p-7">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-navy-200/80 pb-4">
            <div>
              <h3 class="text-lg font-bold text-navy-950">{{ zoomDesign.design.name }}</h3>
              <p class="text-xs text-navy-600">
                Pratinjau resolusi penuh 1800 x 1012 piksel ({{
                  zoomDesign.mode === "group" ? "Mode Rombongan 6 Peserta" : "Mode Individu"
                }})
              </p>
            </div>
            <div class="flex items-center gap-2">
              <a
                :href="downloadUrlFor(zoomDesign.design.id, zoomDesign.mode)"
                download
                class="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-navy-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <UiIcon name="ticket" class="size-3.5" />
                Unduh PNG
              </a>
              <button
                type="button"
                class="rounded-full p-2 text-navy-500 hover:bg-white hover:text-navy-950"
                @click="zoomDesign = null"
              >
                <span class="sr-only">Tutup pratinjau</span>
                <UiIcon name="close" class="size-5" />
              </button>
            </div>
          </div>

          <div class="mt-5">
            <img
              :src="previewUrlFor(zoomDesign.design.id, zoomDesign.mode)"
              :alt="zoomDesign.design.name"
              width="1800"
              height="1012"
              class="block h-auto w-full rounded-xl drop-shadow-xl"
            >
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
