<!-- File: app/components/admin/FormGantiSandi.vue -->
<script setup lang="ts">
import { computed, reactive, ref } from "vue";

import type { AdminActionResult } from "#shared/types/admin";

const form = reactive({
  current_password: "",
  new_password: "",
  confirm_password: "",
});

const pending = ref(false);
const result = ref<AdminActionResult | null>(null);

const err = computed(() =>
  result.value && !result.value.ok ? result.value.fieldErrors : undefined,
);

async function handleSubmit() {
  if (pending.value) return;
  pending.value = true;
  result.value = null;

  try {
    const res = await $fetch<AdminActionResult>("/api/auth/password", {
      method: "POST",
      body: { ...form },
    });

    result.value = res;
    if (res.ok) {
      form.current_password = "";
      form.new_password = "";
      form.confirm_password = "";
    }
  } catch (error) {
    result.value = {
      ok: false,
      message: parseAdminFetchError(error, "Kata sandi gagal diperbarui. Silakan coba lagi.")
        .message,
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
      <h2 class="text-lg font-bold tracking-heading text-navy-950">Ganti kata sandi</h2>
      <p class="mt-1 text-sm text-navy-500">
        Gunakan minimal 10 karakter yang unik. Sesi login di perangkat lain akan otomatis keluar
        setelah kata sandi diperbarui.
      </p>
    </div>

    <AdminPesanAksi v-if="result" :result="result" />

    <AdminTextField
      id="current_password"
      v-model="form.current_password"
      name="current_password"
      type="password"
      label="Kata sandi saat ini"
      wajib
      autocomplete="current-password"
      :error="err?.current_password"
    />

    <AdminTextField
      id="new_password"
      v-model="form.new_password"
      name="new_password"
      type="password"
      label="Kata sandi baru"
      wajib
      :minlength="10"
      autocomplete="new-password"
      bantuan="Minimal 10 karakter dan berbeda dari kata sandi sebelumnya."
      :error="err?.new_password"
    />

    <AdminTextField
      id="confirm_password"
      v-model="form.confirm_password"
      name="confirm_password"
      type="password"
      label="Ulangi kata sandi baru"
      wajib
      :minlength="10"
      autocomplete="new-password"
      :error="err?.confirm_password"
    />

    <div class="flex justify-end border-t border-navy-100 pt-5 [&>button]:min-h-12 [&>button]:w-full sm:[&>button]:w-auto">
      <AdminSubmitButton :pending="pending">
        <UiIcon name="key" class="size-4" />
        Simpan Kata Sandi
      </AdminSubmitButton>
    </div>
  </form>
</template>
