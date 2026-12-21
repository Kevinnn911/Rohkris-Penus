<!-- File: app/components/admin/AksiMedia.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";
import type { ContentStatus } from "#shared/types/db";

const props = defineProps<{
  id: string;
  status: ContentStatus;
  judul: string;
}>();

const emit = defineEmits<{
  updated: [];
}>();

async function jalankan(fn: () => Promise<AdminActionResult>): Promise<AdminActionResult> {
  try {
    const hasil = await fn();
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

function ubahStatus(status: ContentStatus) {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/media/${encodeURIComponent(props.id)}/status`, {
      method: "PATCH",
      body: { status },
    }),
  );
}

function hapusMedia() {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/media/${encodeURIComponent(props.id)}`, {
      method: "DELETE",
    }),
  );
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <NuxtLink
      :to="`/admin/galeri/${props.id}`"
      :class="kelasTombolBulat('secondary')"
      title="Edit"
    >
      <UiIcon name="edit" />
      <span class="sr-only">Edit</span>
    </NuxtLink>

    <AdminTombolAksi
      v-if="props.status !== 'published'"
      label="Terbitkan"
      variant="primary"
      ikon="check"
      :on-aksi="() => ubahStatus('published')"
    />
    <AdminTombolAksi
      v-else
      label="Sembunyikan"
      ikon="eye"
      :on-aksi="() => ubahStatus('draft')"
    />

    <AdminTombolKonfirmasi
      label="Hapus"
      ikon-saja
      ikon="trash"
      :pesan-konfirmasi="`Hapus dokumentasi \u201C${props.judul}\u201D? Tindakan ini tidak dapat dibatalkan.`"
      :on-konfirmasi="hapusMedia"
      label-loading="Menghapus&#x2026;"
    />
  </div>
</template>
