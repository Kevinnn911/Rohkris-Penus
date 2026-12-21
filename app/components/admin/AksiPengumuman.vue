<!-- File: app/components/admin/AksiPengumuman.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";

const props = defineProps<{
  id: string;
  judul: string;
}>();

const emit = defineEmits<{
  updated: [];
}>();

async function hapusPengumuman(): Promise<AdminActionResult> {
  try {
    const hasil = await $fetch<AdminActionResult>(
      `/api/admin/announcements/${encodeURIComponent(props.id)}`,
      { method: "DELETE" },
    );
    if (hasil.ok) {
      emit("updated");
    }
    return hasil;
  } catch (err) {
    return {
      ok: false,
      message: parseAdminFetchError(err, "Terjadi gangguan. Silakan coba lagi.").message,
    };
  }
}
</script>

<template>
  <div class="inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
    <NuxtLink
      :to="`/admin/pengumuman/${props.id}`"
      :class="kelasTombolBulat('secondary')"
      title="Edit"
    >
      <UiIcon name="edit" />
      <span class="sr-only">Edit</span>
    </NuxtLink>

    <AdminTombolKonfirmasi
      label="Hapus"
      ikon-saja
      ikon="trash"
      :pesan-konfirmasi="`Hapus pengumuman \u201C${props.judul}\u201D? Tindakan ini tidak dapat dibatalkan.`"
      :on-konfirmasi="hapusPengumuman"
      label-loading="Menghapus&#x2026;"
    />
  </div>
</template>
