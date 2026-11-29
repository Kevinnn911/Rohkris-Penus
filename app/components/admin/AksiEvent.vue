<!-- File: app/components/admin/AksiEvent.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";
import type { EventStatus } from "#shared/types/db";

const props = defineProps<{
  id: string;
  status: EventStatus;
  unggulan: boolean;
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
  } catch {
    return { ok: false, message: "Terjadi gangguan. Silakan coba lagi." };
  }
}

function ubahStatus(status: EventStatus) {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/events/${encodeURIComponent(props.id)}/status`, {
      method: "PATCH",
      body: { status },
    }),
  );
}

function ubahUnggulan(unggulan: boolean) {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/events/${encodeURIComponent(props.id)}/featured`, {
      method: "PATCH",
      body: { is_featured: unggulan },
    }),
  );
}

function hapusEvent() {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/events/${encodeURIComponent(props.id)}`, {
      method: "DELETE",
    }),
  );
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <NuxtLink
      :to="`/admin/kegiatan/${props.id}`"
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
      label="Tarik publikasi"
      ikon="eye"
      :on-aksi="() => ubahStatus('draft')"
    />

    <AdminTombolAksi
      v-if="props.status !== 'archived'"
      label="Arsipkan"
      ikon-saja
      ikon="archive"
      :on-aksi="() => ubahStatus('archived')"
    />

    <AdminTombolAksi
      v-if="props.status !== 'cancelled'"
      label="Batalkan"
      ikon-saja
      ikon="close"
      :on-aksi="() => ubahStatus('cancelled')"
    />

    <AdminTombolAksi
      :label="props.unggulan ? 'Lepas unggulan' : 'Jadikan unggulan'"
      ikon-saja
      ikon="star"
      :on-aksi="() => ubahUnggulan(!props.unggulan)"
    />

    <AdminTombolKonfirmasi
      label="Hapus"
      ikon-saja
      ikon="trash"
      :pesan-konfirmasi="`Hapus kegiatan \u201C${props.judul}\u201D secara permanen? Tindakan ini tidak dapat dibatalkan. Pertimbangkan memakai Arsipkan bila hanya ingin menyembunyikannya.`"
      :on-konfirmasi="hapusEvent"
      label-loading="Menghapus&#x2026;"
    />
  </div>
</template>
