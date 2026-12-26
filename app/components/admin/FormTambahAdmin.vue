<!-- File: app/components/admin/FormTambahAdmin.vue -->
<script setup lang="ts">
import { computed, reactive, ref } from "vue";

import type { AdminActionResult } from "#shared/types/admin";

const emit = defineEmits<{
  saved: [result: AdminActionResult];
}>();

const ROLE_OPTIONS = [
  { value: "admin", label: "Admin \u2014 akses penuh termasuk kelola admin" },
  { value: "super_admin", label: "Super Admin \u2014 akses penuh setara Admin" },
  { value: "editor", label: "Editor \u2014 kelola konten & scan hari-H" },
] as const;

const form = reactive({
  email: "",
  display_name: "",
  password: "",
  role: "admin",
});

const pending = ref(false);
const result = ref<AdminActionResult | null>(null);

const err = computed(() => (result.value && !result.value.ok ? result.value.fieldErrors : undefined));

async function handleSubmit() {
  if (pending.value) return;
  pending.value = true;
  result.value = null;

  try {
    const res = await $fetch<AdminActionResult>("/api/admin/admins", {
      method: "POST",
      body: { ...form },
    });

    result.value = res;
    if (res.ok) {
      form.email = "";
      form.display_name = "";
      form.password = "";
      form.role = "admin";
      emit("saved", res);
    }
  } catch (err) {
    result.value = {
      ok: false,
      message: parseAdminFetchError(err, "Admin gagal ditambahkan. Silakan coba lagi.").message,
    };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form
    class="space-y-5 rounded-bar border border-navy-200/80 bg-white p-6 sm:p-8"
    @submit.prevent="handleSubmit"
  >
    <div>
      <h3 class="text-lg font-bold tracking-heading text-navy-950">Formulir admin baru</h3>
      <p class="mt-1 text-sm text-navy-500">Semua isian bertanda * wajib diisi.</p>
    </div>

    <AdminPesanAksi v-if="result" :result="result" />

    <AdminTextField
      id="email"
      v-model="form.email"
      name="email"
      type="email"
      label="Email"
      wajib
      autocomplete="off"
      bantuan="Dipakai untuk masuk ke panel admin."
      :error="err?.email"
    />

    <AdminTextField
      id="display_name"
      v-model="form.display_name"
      name="display_name"
      label="Nama tampilan"
      wajib
      :error="err?.display_name"
    />

    <AdminTextField
      id="password"
      v-model="form.password"
      name="password"
      type="password"
      label="Kata sandi awal"
      wajib
      :minlength="10"
      autocomplete="new-password"
      bantuan="Minimal 10 karakter. Sampaikan langsung ke admin baru; minta ia segera menggantinya lewat menu Akun & Sandi."
      :error="err?.password"
    />

    <AdminSelectField
      id="role"
      v-model="form.role"
      name="role"
      label="Peran"
      :options="ROLE_OPTIONS"
      :error="err?.role"
    />

    <div class="flex justify-end border-t border-navy-100 pt-5 [&>button]:min-h-12 [&>button]:w-full sm:[&>button]:w-auto">
      <AdminSubmitButton :pending="pending">
        Tambah Admin
      </AdminSubmitButton>
    </div>
  </form>
</template>
