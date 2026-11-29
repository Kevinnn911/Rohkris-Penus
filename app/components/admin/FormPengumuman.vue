<!-- File: app/components/admin/FormPengumuman.vue -->
<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import type { AnnouncementRow } from "#shared/types/db";

const props = defineProps<{
  pengumuman?: AnnouncementRow;
}>();

const emit = defineEmits<{
  saved: [result: AdminActionResult];
}>();

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft (belum tampil publik)" },
  { value: "published", label: "Terbit" },
  { value: "archived", label: "Arsip" },
] as const;

function buildInitialState(pengumuman?: AnnouncementRow) {
  return {
    title: pengumuman?.title ?? "",
    body: pengumuman?.body ?? "",
    starts_at: toDatetimeLocalValue(pengumuman?.starts_at),
    ends_at: toDatetimeLocalValue(pengumuman?.ends_at),
    priority: String(pengumuman?.priority ?? 0),
    status: pengumuman?.status ?? "draft",
  };
}

const form = reactive(buildInitialState(props.pengumuman));
const pending = ref(false);
const result = ref<AdminActionResult | null>(null);

watch(
  () => props.pengumuman,
  (pengumuman) => {
    Object.assign(form, buildInitialState(pengumuman));
  },
);

const err = computed(() => (result.value && !result.value.ok ? result.value.fieldErrors : undefined));

async function handleSubmit() {
  if (pending.value) return;
  pending.value = true;
  result.value = null;

  try {
    const endpoint = props.pengumuman
      ? `/api/admin/announcements/${encodeURIComponent(props.pengumuman.id)}`
      : "/api/admin/announcements";
    const method = props.pengumuman ? "PATCH" : "POST";

    const res = await $fetch<AdminActionResult>(endpoint, {
      method,
      body: { ...form },
    });

    result.value = res;
    if (res.ok) {
      emit("saved", res);
    }
  } catch {
    result.value = {
      ok: false,
      message: "Perubahan gagal disimpan. Silakan coba lagi.",
    };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form class="space-y-6" @submit.prevent="handleSubmit">
    <AdminFieldGroup
      judul="Isi Pengumuman"
      deskripsi="Pesan singkat yang tampil di beranda."
      ikon="megaphone"
    >
      <AdminTextField
        id="title"
        v-model="form.title"
        name="title"
        label="Judul"
        wajib
        :error="err?.title"
      />

      <AdminTextArea
        id="body"
        v-model="form.body"
        name="body"
        label="Isi singkat"
        :rows="4"
        bantuan="Tampil di beranda. Gunakan kalimat ringkas."
        :error="err?.body"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Masa Tayang"
      deskripsi="Kosongkan bila ingin tampil terus. Pengumuman kedaluwarsa otomatis berhenti tampil."
      ikon="clock"
    >
      <div class="grid gap-5 sm:grid-cols-2">
        <AdminTextField
          id="starts_at"
          v-model="form.starts_at"
          name="starts_at"
          label="Mulai tayang"
          type="datetime-local"
          :error="err?.starts_at"
        />
        <AdminTextField
          id="ends_at"
          v-model="form.ends_at"
          name="ends_at"
          label="Berhenti tayang"
          type="datetime-local"
          :error="err?.ends_at"
        />
      </div>

      <div class="grid gap-5 sm:grid-cols-2">
        <AdminTextField
          id="priority"
          v-model="form.priority"
          name="priority"
          label="Prioritas"
          type="number"
          :min="0"
          :max="100"
          bantuan="Angka lebih besar tampil lebih dulu. Rentang 0&ndash;100."
          :error="err?.priority"
        />

        <AdminSelectField
          id="status"
          v-model="form.status"
          name="status"
          label="Status publikasi"
          :options="STATUS_OPTIONS"
          wajib
          :error="err?.status"
        />
      </div>
    </AdminFieldGroup>

    <AdminBilahAksiForm :hasil="result" catatan="Kolom bertanda * wajib diisi.">
      <UiButtonLink href="/admin/pengumuman" variant="secondary">
        Batal
      </UiButtonLink>
      <AdminSubmitButton :pending="pending">
        <UiIcon name="check" class="size-4" />
        {{ props.pengumuman ? "Simpan Perubahan" : "Simpan Pengumuman" }}
      </AdminSubmitButton>
    </AdminBilahAksiForm>
  </form>
</template>
