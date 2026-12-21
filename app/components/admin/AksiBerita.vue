<!-- File: app/components/admin/AksiBerita.vue -->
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
    $fetch<AdminActionResult>(`/api/admin/news/${encodeURIComponent(props.id)}/status`, {
      method: "PATCH",
      body: { status },
    }),
  );
}

function hapusBerita() {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/news/${encodeURIComponent(props.id)}`, {
      method: "DELETE",
    }),
  );
}
</script>

<template>
  <div class="inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
    <AdminTombolAksi
      v-if="props.status !== 'published'"
      label="Terbitkan"
      variant="primary"
      ikon="check"
      :on-aksi="() => ubahStatus('published')"
    />
    <AdminTombolAksi
      v-else
      label="Tarik publikasi"
      ikon="eye"
      :on-aksi="() => ubahStatus('draft')"
    />

    <NuxtLink
      :to="`/admin/berita/${props.id}`"
      :class="kelasTombolBulat('secondary')"
      title="Edit"
    >
      <UiIcon name="edit" />
      <span class="sr-only">Edit</span>
    </NuxtLink>

    <AdminTombolAksi
      v-if="props.status !== 'archived'"
      label="Arsipkan"
      ikon-saja
      ikon="archive"
      :on-aksi="() => ubahStatus('archived')"
    />

    <AdminTombolKonfirmasi
      label="Hapus"
      ikon-saja
      ikon="trash"
      :pesan-konfirmasi="`Hapus berita \u201C${props.judul}\u201D secara permanen? Tindakan ini tidak dapat dibatalkan.`"
      :on-konfirmasi="hapusBerita"
      label-loading="Menghapus&#x2026;"
    />
  </div>
</template>
