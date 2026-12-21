<!-- File: app/pages/admin/kegiatan/[id]/index.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { AdminActionResult, AdminEventDetailResponse } from "#shared/types/admin";
import type { EventRow } from "#shared/types/db";
import type { AdminAuthState } from "#shared/utils/admin-route-guard";

definePageMeta({
  layout: "admin",
  middleware: ["admin-auth"],
  key: (route) => String(route.params.id),
});

const props = defineProps<{
  event?: EventRow;
}>();

const emit = defineEmits<{
  eventUpdated: [];
}>();

const route = useRoute();
const eventId = computed(() => String(route.params.id ?? ""));
const headers = useRequestHeaders(["cookie"]);
const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);
const canDeleteEvent = computed(() => {
  const role = authState.value?.admin?.role;
  return role === "super_admin" || role === "admin";
});

const { data: fallbackData, refresh: refreshFallback } = await useAsyncData<AdminEventDetailResponse | null>(
  () => `admin-event-detail-${eventId.value}`,
  async () => {
    if (props.event) return null;
    return $fetch<AdminEventDetailResponse>(
      `/api/admin/events/${encodeURIComponent(eventId.value)}`,
      { headers },
    );
  },
  {
    watch: [eventId],
  },
);

const activeEvent = computed(() => props.event ?? fallbackData.value?.event);

async function handleSaved() {
  emit("eventUpdated");
  if (!props.event) {
    await refreshFallback();
  }
}

async function handleDelete(): Promise<AdminActionResult> {
  if (!activeEvent.value) {
    return { ok: false, message: "Kegiatan tidak ditemukan." };
  }

  try {
    const res = await $fetch<AdminActionResult>(
      `/api/admin/events/${encodeURIComponent(activeEvent.value.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      await navigateTo("/admin/kegiatan");
    }
    return res;
  } catch (err) {
    return {
      ok: false,
      message: parseAdminFetchError(err, "Kegiatan gagal dihapus. Silakan coba lagi.").message,
    };
  }
}
</script>

<template>
  <div v-if="activeEvent" class="mx-auto max-w-3xl space-y-8">
    <AdminKepalaHalamanAdmin
      eyebrow="Kegiatan"
      judul="Edit Kegiatan"
      deskripsi="Perubahan langsung tampil di website publik setelah disimpan."
    >
      <template v-if="canDeleteEvent" #aksi>
        <AdminTombolKonfirmasi
          label="Hapus Kegiatan"
          ikon="trash"
          :pesan-konfirmasi="`Hapus kegiatan \u201C${activeEvent.title}\u201D secara permanen? Tindakan ini tidak dapat dibatalkan. Pertimbangkan mengubah status ke Arsip bila hanya ingin menyembunyikannya.`"
          :on-konfirmasi="handleDelete"
          label-loading="Menghapus&#x2026;"
        />
      </template>
    </AdminKepalaHalamanAdmin>

    <AdminFormEvent :event="activeEvent" @saved="handleSaved" />
  </div>
</template>
