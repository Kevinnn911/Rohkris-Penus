<!-- File: app/components/admin/AksiEvent.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";
import type { EventStatus } from "#shared/types/db";

const props = withDefaults(
  defineProps<{
    id: string;
    status: EventStatus;
    unggulan: boolean;
    judul: string;
    canDelete?: boolean;
  }>(),
  {
    canDelete: true,
  },
);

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

function duplikatEvent() {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/events/${encodeURIComponent(props.id)}/duplicate`, {
      method: "POST",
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
  <div class="inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
    <AdminTombolAksi
      v-if="props.status !== 'published'"
      label="Terbitkan"
      variant="primary"
      ikon="check"
      :on-aksi="() => ubahStatus('published')"
    />
    <AdminTombolKonfirmasi
      v-else
      label="Tarik publikasi"
      ikon="eye"
      :pesan-konfirmasi="`Kembalikan kegiatan \u201C${props.judul}\u201D menjadi draft? Halaman publik dan formulir pendaftaran tidak dapat diakses selama berstatus draft.`"
      :on-konfirmasi="() => ubahStatus('draft')"
      label-loading="Memproses&#x2026;"
    />

    <NuxtLink
      :to="`/admin/kegiatan/${props.id}`"
      :class="kelasTombolBulat('secondary')"
      title="Edit"
    >
      <UiIcon name="edit" />
      <span class="sr-only">Edit</span>
    </NuxtLink>

    <AdminTombolAksi
      label="Duplikat sebagai draft"
      ikon-saja
      ikon="copy"
      :on-aksi="duplikatEvent"
    />

    <AdminTombolAksi
      :label="props.unggulan ? 'Lepas unggulan' : 'Jadikan unggulan'"
      :variant="props.unggulan ? 'gold' : 'secondary'"
      ikon-saja
      ikon="star"
      :on-aksi="() => ubahUnggulan(!props.unggulan)"
    />

    <AdminTombolAksi
      v-if="props.status !== 'archived'"
      label="Arsipkan"
      ikon-saja
      ikon="archive"
      :on-aksi="() => ubahStatus('archived')"
    />

    <AdminTombolKonfirmasi
      v-if="props.status !== 'cancelled'"
      label="Batalkan"
      ikon-saja
      ikon="close"
      :pesan-konfirmasi="`Tandai kegiatan \u201C${props.judul}\u201D sebagai DIBATALKAN? Seluruh E-Tiket yang telah terbit akan ditandai tidak berlaku.`"
      :on-konfirmasi="() => ubahStatus('cancelled')"
      label-loading="Memproses&#x2026;"
    />

    <AdminTombolKonfirmasi
      v-if="props.canDelete"
      label="Hapus"
      ikon-saja
      ikon="trash"
      :pesan-konfirmasi="`Hapus kegiatan \u201C${props.judul}\u201D secara permanen? Seluruh formulir internal, respons pendaftar, dan E-Tiket terkait juga ikut terhapus permanen.`"
      :on-konfirmasi="hapusEvent"
      label-loading="Menghapus&#x2026;"
    />
  </div>
</template>
