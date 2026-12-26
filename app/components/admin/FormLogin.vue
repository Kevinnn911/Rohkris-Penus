<!-- File: app/components/admin/FormLogin.vue -->
<script setup lang="ts">
import { ref } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import type { AdminAuthState } from "#shared/utils/admin-route-guard";

const props = defineProps<{
  secretKey?: string;
}>();

const email = ref("");
const password = ref("");
const pending = ref(false);
const result = ref<AdminActionResult | null>(null);

async function handleSubmit() {
  if (pending.value) return;
  pending.value = true;
  result.value = null;

  try {
    const res = await $fetch<{ ok: boolean; message?: string }>("/api/auth/login", {
      method: "POST",
      body: {
        email: email.value,
        password: password.value,
        secretKey: props.secretKey ?? "",
      },
    });

    if (!res.ok) {
      result.value = {
        ok: false,
        message: res.message ?? "Gagal masuk. Periksa kembali isian Anda.",
      };
      return;
    }

    const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);
    authState.value = null;
    await navigateTo("/admin");
  } catch {
    result.value = {
      ok: false,
      message: "Terjadi gangguan saat masuk. Silakan coba lagi.",
    };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form class="space-y-5" @submit.prevent="handleSubmit">
    <AdminPesanAksi v-if="result && !result.ok" :result="result" />

    <AdminTextField
      id="email"
      v-model="email"
      name="email"
      label="Email"
      type="email"
      wajib
      autocomplete="email"
    />

    <AdminTextField
      id="password"
      v-model="password"
      name="password"
      label="Kata sandi"
      type="password"
      wajib
      autocomplete="current-password"
    />

    <div class="pt-1 [&>button]:min-h-12 [&>button]:w-full [&>button]:text-md">
      <AdminSubmitButton :pending="pending" label-loading="Memproses&#x2026;">
        Masuk
      </AdminSubmitButton>
    </div>

    <p class="flex items-start gap-2.5 rounded-2xl bg-ivory-100 px-4 py-3 text-xs leading-relaxed text-navy-600">
      <UiIcon name="info" class="mt-px size-4 shrink-0 text-navy-500" />
      <span>
        Akun pengurus dibuat oleh Admin atau Super Admin melalui menu Kelola Admin. Hubungi pembina
        bila Anda belum memiliki akses.
      </span>
    </p>
  </form>
</template>
