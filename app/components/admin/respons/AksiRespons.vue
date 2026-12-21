<!-- File: app/components/admin/respons/AksiRespons.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import { buttonClasses } from "#shared/utils/button-classes";

const props = withDefaults(
  defineProps<{
    eventId: string;
    total: number;
    mode?: "csv" | "single" | "all";
    responseId?: string;
    nomor?: number;
  }>(),
  {
    mode: "single",
    responseId: undefined,
    nomor: 1,
  },
);

const emit = defineEmits<{
  deleted: [nextNomor?: number];
}>();

const csvBaseUrl = computed(
  () => `/admin/kegiatan/${encodeURIComponent(props.eventId)}/respons/csv`,
);

async function handleDeleteSingle(): Promise<AdminActionResult> {
  if (!props.responseId) {
    return { ok: false, message: "Respons tidak ditemukan." };
  }
  try {
    const res = await $fetch<AdminActionResult>(
      `/api/admin/events/${encodeURIComponent(props.eventId)}/responses/${encodeURIComponent(props.responseId)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      const nextNomor = Math.min(props.nomor, Math.max(1, props.total - 1));
      emit("deleted", nextNomor);
    }
    return res;
  } catch (err) {
    return {
      ok: false,
      message: parseAdminFetchError(err, "Gagal menghapus respons. Silakan coba lagi.").message,
    };
  }
}

async function handleDeleteAll(): Promise<AdminActionResult> {
  try {
    const res = await $fetch<AdminActionResult>(
      `/api/admin/events/${encodeURIComponent(props.eventId)}/responses`,
      { method: "DELETE" },
    );
    if (res.ok) {
      emit("deleted");
    }
    return res;
  } catch (err) {
    return {
      ok: false,
      message: parseAdminFetchError(err, "Gagal menghapus semua respons. Silakan coba lagi.").message,
    };
  }
}
</script>

<template>
  <div v-if="props.mode === 'csv'" class="flex flex-wrap gap-2">
    <a :href="csvBaseUrl" :class="buttonClasses('secondary', 'md')" download>
      <UiIcon name="download" class="size-4" />
      CSV (Google Sheets)
    </a>
    <a
      :href="`${csvBaseUrl}?pemisah=titikkoma`"
      :class="buttonClasses('secondary', 'md')"
      download
    >
      <UiIcon name="download" class="size-4" />
      CSV (Excel)
    </a>
  </div>

  <AdminTombolKonfirmasi
    v-else-if="props.mode === 'all'"
    label="Hapus semua respons"
    ikon="trash"
    :pesan-konfirmasi="`Seluruh ${props.total} respons dan berkasnya akan dihapus permanen, dan kuota kembali kosong. Unduh CSV dulu bila masih dibutuhkan. Lanjutkan?`"
    :on-konfirmasi="handleDeleteAll"
    label-loading="Menghapus&#x2026;"
  />

  <AdminTombolKonfirmasi
    v-else
    label="Hapus respons"
    ikon="trash"
    pesan-konfirmasi="Respons ini beserta berkas lampirannya akan dihapus permanen. Lanjutkan?"
    :on-konfirmasi="handleDeleteSingle"
    label-loading="Menghapus&#x2026;"
  />
</template>
