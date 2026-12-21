<!-- File: app/pages/admin/kegiatan/index.vue -->
<script setup lang="ts">
import { computed, ref } from "vue";

import type { AdminEventsListResponse } from "#shared/types/admin";
import type { EventStatus } from "#shared/types/db";
import type { BadgeTone } from "#shared/types/ui";
import type { AdminAuthState } from "#shared/utils/admin-route-guard";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const headers = useRequestHeaders(["cookie"]);
const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);
const canDeleteEvent = computed(() => {
  const role = authState.value?.admin?.role;
  return role === "super_admin" || role === "admin";
});

const { data, error, refresh } = await useAsyncData<AdminEventsListResponse>(
  "admin-events-list",
  () => $fetch<AdminEventsListResponse>("/api/admin/events", { headers }),
);

const STATUS_TONE: Record<string, BadgeTone> = {
  published: "success",
  draft: "warning",
  archived: "neutral",
  cancelled: "danger",
};

const STATUS_LABEL: Record<string, string> = {
  published: "Terbit",
  draft: "Draft",
  archived: "Arsip",
  cancelled: "Dibatalkan",
};

const FILTER_STATUS: ReadonlyArray<{ id: "all" | EventStatus; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "published", label: "Terbit" },
  { id: "draft", label: "Draft" },
  { id: "archived", label: "Arsip" },
  { id: "cancelled", label: "Dibatalkan" },
];

const search = ref("");
const filterStatus = ref<"all" | EventStatus>("all");

const events = computed(() => data.value?.events ?? []);
const filteredEvents = computed(() => {
  const q = search.value.trim().toLowerCase();
  return events.value.filter((event) => {
    if (filterStatus.value !== "all" && event.status !== filterStatus.value) return false;
    if (!q) return true;
    const haystack = [event.title, event.slug, event.category, event.location]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
});

function resetFilter() {
  search.value = "";
  filterStatus.value = "all";
}
</script>

<template>
  <UiErrorState
    v-if="error && !data"
    title="Gagal memuat kegiatan"
    description="Daftar kegiatan belum dapat diambil. Muat ulang halaman untuk mencoba lagi."
  />

  <div v-else-if="data" class="space-y-8">
    <AdminKepalaHalamanAdmin eyebrow="Konten" judul="Kelola Kegiatan">
      <template #deskripsi>
        <strong class="font-semibold text-navy-900">{{ events.length }} kegiatan</strong>
        {{ " " }}tersimpan. Draft tidak terlihat oleh pengunjung.
      </template>
      <template #aksi>
        <UiButtonLink href="/admin/kegiatan/baru">
          <UiIcon name="plus" class="size-4" />
          Buat Kegiatan
        </UiButtonLink>
      </template>
    </AdminKepalaHalamanAdmin>

    <AdminKosongAdmin
      v-if="events.length === 0"
      ikon="calendar"
      judul="Belum ada kegiatan"
      deskripsi="Mulai dengan membuat kegiatan pertama. Simpan sebagai draft dulu bila belum siap diumumkan."
    >
      <template #aksi>
        <UiButtonLink href="/admin/kegiatan/baru">
          <UiIcon name="plus" class="size-4" />
          Buat Kegiatan
        </UiButtonLink>
      </template>
    </AdminKosongAdmin>

    <div v-else class="space-y-4">
      <div class="flex flex-col gap-3 rounded-2xl border border-navy-200/80 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative max-w-sm flex-1">
          <input
            v-model="search"
            type="search"
            placeholder="Cari judul, slug, kategori, atau lokasi..."
            class="min-h-10 w-full rounded-full border border-navy-200 bg-navy-50/50 pr-4 pl-10 text-sm text-navy-950 placeholder:text-navy-400 focus:border-navy-950 focus:bg-white focus:ring-2 focus:ring-gold-200 focus:outline-none"
          >
          <UiIcon
            name="search"
            class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-navy-400"
          />
        </div>

        <div class="flex flex-wrap items-center gap-1 rounded-full bg-navy-100/70 p-1">
          <button
            v-for="item in FILTER_STATUS"
            :key="item.id"
            type="button"
            :class="
              cn(
                'pressable cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors',
                filterStatus === item.id
                  ? 'bg-navy-950 text-white shadow-sm'
                  : 'text-navy-700 hover:bg-navy-200/60 hover:text-navy-950',
              )
            "
            @click="filterStatus = item.id"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <div
        v-if="filteredEvents.length === 0"
        class="rounded-card border border-dashed border-navy-300 bg-white px-6 py-12 text-center"
      >
        <p class="text-base font-semibold text-navy-950">Tidak ada kegiatan yang cocok</p>
        <p class="mt-1 text-sm text-navy-600">
          Coba ubah kata kunci pencarian atau pilih filter status lainnya.
        </p>
        <div class="mt-4">
          <UiButton variant="secondary" size="sm" @click="resetFilter">
            Reset filter
          </UiButton>
        </div>
      </div>

      <AdminKartuTabel v-else>
        <table :class="kelasTabel.tabel">
          <caption class="sr-only">Daftar seluruh kegiatan Rohkris</caption>
          <thead :class="kelasTabel.thead">
            <tr>
              <th scope="col" :class="kelasTabel.th">Judul</th>
              <th scope="col" :class="kelasTabel.th">Jadwal</th>
              <th scope="col" :class="kelasTabel.th">Status</th>
              <th scope="col" :class="kelasTabel.th">Pendaftaran</th>
              <th scope="col" :class="`${kelasTabel.th} text-right`">Aksi</th>
            </tr>
          </thead>
          <tbody :class="kelasTabel.tbody">
            <tr v-for="event in filteredEvents" :key="event.id" :class="kelasTabel.tr">
              <td :class="`${kelasTabel.td} min-w-[13rem] max-w-[18rem]`">
                <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <NuxtLink :to="`/admin/kegiatan/${event.id}`" :class="kelasTabel.tautanJudul">
                    {{ event.title }}
                  </NuxtLink>
                  <UiBadge v-if="event.is_featured" tone="neutral">
                    Unggulan
                  </UiBadge>
                </div>
                <p class="mt-0.5 truncate text-xs text-navy-500">/{{ event.slug }}</p>
              </td>
              <td :class="`${kelasTabel.td} whitespace-nowrap`">
                <p class="font-medium tabular-nums text-navy-900">
                  {{ formatTanggalSingkat(event.start_at) ?? "\u2014" }}
                </p>
                <p class="mt-0.5 text-xs text-navy-500">{{ event.category }}</p>
              </td>
              <td :class="`${kelasTabel.td} whitespace-nowrap`">
                <UiBadge :tone="STATUS_TONE[event.status] ?? 'neutral'">
                  {{ STATUS_LABEL[event.status] ?? event.status }}
                </UiBadge>
              </td>
              <td :class="`${kelasTabel.td} whitespace-nowrap`">
                <UiBadge :tone="getRegistrationLabel(getRegistrationState(event)).tone">
                  {{ getRegistrationLabel(getRegistrationState(event)).text }}
                </UiBadge>
                <div
                  v-if="event.registration_mode === 'internal'"
                  class="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs"
                >
                  <NuxtLink
                    :to="`/admin/kegiatan/${event.id}/respons`"
                    class="text-navy-600 underline-offset-4 hover:text-navy-950 hover:underline"
                  >
                    {{ event.form?.responseCount ?? 0 }}{{ event.form?.quota ? `/${event.form.quota}` : "" }} peserta
                  </NuxtLink>
                  <NuxtLink
                    :to="`/admin/kegiatan/${event.id}/scan`"
                    class="inline-flex items-center gap-1 font-semibold text-navy-900 underline-offset-4 hover:underline"
                  >
                    <UiIcon name="ticket" class="size-3.5" />
                    Pindai QR
                  </NuxtLink>
                </div>
              </td>
              <td :class="`${kelasTabel.td} text-right whitespace-nowrap`">
                <AdminAksiEvent
                  :id="event.id"
                  :status="event.status"
                  :unggulan="event.is_featured"
                  :judul="event.title"
                  :can-delete="canDeleteEvent"
                  @updated="refresh()"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </AdminKartuTabel>
    </div>
  </div>
</template>
