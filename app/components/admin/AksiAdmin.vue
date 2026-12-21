<!-- File: app/components/admin/AksiAdmin.vue -->
<script setup lang="ts">
import type { AdminActionResult } from "#shared/types/admin";
import type { AdminRole } from "#shared/types/db";

const props = defineProps<{
  id: string;
  aktif: boolean;
  role: AdminRole;
  nama: string;
  diriSendiri: boolean;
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

function ubahStatus(aktif: boolean) {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/admins/${encodeURIComponent(props.id)}/status`, {
      method: "PATCH",
      body: { is_active: aktif },
    }),
  );
}

function ubahPeran(role: AdminRole) {
  return jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/admins/${encodeURIComponent(props.id)}/role`, {
      method: "PATCH",
      body: { role },
    }),
  );
}
</script>

<template>
  <span
    v-if="props.diriSendiri"
    class="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1.5 text-xs font-medium text-navy-600 ring-1 ring-inset ring-navy-200"
  >
    <UiIcon name="lock" class="size-3.5 text-navy-500" />
    Akun Anda sendiri
  </span>

  <div v-else class="inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
    <AdminTombolKonfirmasi
      v-if="props.aktif"
      label="Cabut akses"
      :pesan-konfirmasi="`Cabut akses admin untuk ${props.nama}? Akun ini langsung kehilangan hak begitu permintaan berikutnya diperiksa.`"
      :on-konfirmasi="() => ubahStatus(false)"
      label-loading="Memproses&#x2026;"
    />
    <AdminTombolAksi
      v-else
      label="Aktifkan"
      variant="primary"
      :on-aksi="() => ubahStatus(true)"
    />

    <AdminTombolKonfirmasi
      v-if="props.role !== 'super_admin'"
      label="Jadikan Super Admin"
      :pesan-konfirmasi="`Angkat ${props.nama} menjadi Super Admin? Super Admin memiliki hak penuh termasuk mengelola dan mencabut akun admin lain.`"
      :on-konfirmasi="() => ubahPeran('super_admin')"
      label-loading="Memproses&#x2026;"
    />
    <AdminTombolAksi
      v-else
      label="Turunkan ke Admin"
      :on-aksi="() => ubahPeran('admin')"
    />
  </div>
</template>
