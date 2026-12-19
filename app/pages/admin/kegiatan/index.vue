<!-- File: app/pages/admin/kegiatan/index.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminEventsListResponse } from "#shared/types/admin";
import type { BadgeTone } from "#shared/types/ui";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
});

const headers = useRequestHeaders(["cookie"]);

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

const events = computed(() => data.value?.events ?? []);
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

    <AdminKartuTabel v-else>
      <table :class="`${kelasTabel.tabel} min-w-[66rem]`">
        <caption class="sr-only">Daftar seluruh kegiatan Rohkris</caption>
        <thead :class="kelasTabel.thead">
          <tr>
            <th scope="col" :class="kelasTabel.th">Judul</th>
            <th scope="col" :class="kelasTabel.th">Kategori</th>
            <th scope="col" :class="kelasTabel.th">Tanggal</th>
            <th scope="col" :class="kelasTabel.th">Status</th>
            <th scope="col" :class="kelasTabel.th">Pendaftaran</th>
            <th scope="col" :class="kelasTabel.th">Aksi</th>
          </tr>
        </thead>
        <tbody :class="kelasTabel.tbody">
          <tr v-for="event in events" :key="event.id" :class="kelasTabel.tr">
            <td :class="`${kelasTabel.td} max-w-[18rem]`">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <NuxtLink :to="`/admin/kegiatan/${event.id}`" :class="kelasTabel.tautanJudul">
                  {{ event.title }}
                </NuxtLink>
                <UiBadge v-if="event.is_featured" tone="gold" :dot="false">
                  <UiIcon name="star" class="size-3.5" />
                  Unggulan
                </UiBadge>
              </div>
              <p class="mt-1 truncate text-xs text-navy-500">/{{ event.slug }}</p>
            </td>
            <td :class="`${kelasTabel.td} whitespace-nowrap text-navy-700`">
              {{ event.category }}
            </td>
            <td :class="`${kelasTabel.td} whitespace-nowrap tabular-nums text-navy-700`">
              {{ formatTanggalSingkat(event.start_at) ?? "\u2014" }}
            </td>
            <td :class="kelasTabel.td">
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
                class="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs"
              >
                <NuxtLink
                  :to="`/admin/kegiatan/${event.id}/respons`"
                  class="text-navy-600 underline-offset-4 hover:text-navy-950 hover:underline"
                >
                  Formulir internal &middot; {{ event.form?.responseCount ?? 0 }}
                  {{ event.form?.quota ? `/${event.form.quota}` : "" }} peserta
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
            <td :class="`${kelasTabel.td} min-w-[25rem]`">
              <AdminAksiEvent
                :id="event.id"
                :status="event.status"
                :unggulan="event.is_featured"
                :judul="event.title"
                @updated="refresh()"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </AdminKartuTabel>
  </div>
</template>
