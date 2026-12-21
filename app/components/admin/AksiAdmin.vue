<!-- File: app/components/admin/AksiAdmin.vue -->
<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from "vue";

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

const ROLE_OPTIONS: ReadonlyArray<{ value: AdminRole; label: string }> = [
  { value: "editor", label: "Editor" },
  { value: "admin", label: "Admin" },
  { value: "super_admin", label: "Super Admin" },
];

const dialogId = useId();
const rolePending = ref(false);
const roleError = ref<string | null>(null);
const selectedRole = ref<AdminRole>(props.role);

watch(
  () => props.role,
  (nextRole) => {
    selectedRole.value = nextRole;
  },
);

const resetOpen = ref(false);
const resetPassword = ref("");
const resetConfirm = ref("");
const resetPending = ref(false);
const resetResult = ref<AdminActionResult | null>(null);

let overflowAwal = "";

function tutupReset() {
  if (resetPending.value) return;
  resetOpen.value = false;
  resetPassword.value = "";
  resetConfirm.value = "";
  resetResult.value = null;
}

function onResetKeyDown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    tutupReset();
  }
}

watch(resetOpen, (open) => {
  if (!import.meta.client) return;
  if (open) {
    overflowAwal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onResetKeyDown);
  } else {
    document.removeEventListener("keydown", onResetKeyDown);
    document.body.style.overflow = overflowAwal;
  }
});

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  if (resetOpen.value) {
    document.removeEventListener("keydown", onResetKeyDown);
    document.body.style.overflow = overflowAwal;
  }
});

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

async function handleRoleChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  const nextRole = target.value as AdminRole;
  if (nextRole === props.role) return;

  rolePending.value = true;
  roleError.value = null;
  selectedRole.value = nextRole;

  const hasil = await jalankan(() =>
    $fetch<AdminActionResult>(`/api/admin/admins/${encodeURIComponent(props.id)}/role`, {
      method: "PATCH",
      body: { role: nextRole },
    }),
  );

  if (!hasil.ok) {
    selectedRole.value = props.role;
    roleError.value = hasil.message;
  }
  rolePending.value = false;
}

async function handleResetSubmit() {
  if (resetPending.value) return;
  resetResult.value = null;

  if (resetPassword.value.length < 10) {
    resetResult.value = { ok: false, message: "Kata sandi baru minimal 10 karakter." };
    return;
  }
  if (resetPassword.value !== resetConfirm.value) {
    resetResult.value = { ok: false, message: "Konfirmasi kata sandi belum cocok." };
    return;
  }

  resetPending.value = true;
  try {
    const res = await $fetch<AdminActionResult>(
      `/api/admin/admins/${encodeURIComponent(props.id)}/password`,
      {
        method: "PATCH",
        body: { password: resetPassword.value },
      },
    );
    resetResult.value = res;
    if (res.ok) {
      resetPassword.value = "";
      resetConfirm.value = "";
      await nextTick();
    }
  } catch (err) {
    resetResult.value = {
      ok: false,
      message: parseAdminFetchError(err, "Gagal mengatur ulang kata sandi.").message,
    };
  } finally {
    resetPending.value = false;
  }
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

  <div v-else class="inline-flex flex-col items-end gap-1">
    <div class="inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
      <label class="sr-only" :for="`role-${props.id}`">Ubah peran {{ props.nama }}</label>
      <select
        :id="`role-${props.id}`"
        :value="selectedRole"
        :disabled="rolePending"
        aria-label="Ubah peran admin"
        class="min-h-9 cursor-pointer rounded-full border border-navy-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-950 transition-colors hover:border-navy-300 focus:border-navy-950 focus:outline-none disabled:opacity-60"
        @change="handleRoleChange"
      >
        <option v-for="opt in ROLE_OPTIONS" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </option>
      </select>

      <button
        type="button"
        :class="kelasTombolBulat('secondary')"
        title="Reset kata sandi"
        aria-haspopup="dialog"
        @click="resetOpen = true"
      >
        <UiIcon name="key" />
        <span class="sr-only">Reset kata sandi {{ props.nama }}</span>
      </button>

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
    </div>

    <p v-if="roleError" role="alert" class="text-xs font-medium text-danger-700">
      {{ roleError }}
    </p>

    <Teleport to="body">
      <div
        v-if="resetOpen"
        class="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:items-center sm:p-4"
        @click="($event.target === $event.currentTarget && !resetPending) && tutupReset()"
      >
        <div
          role="dialog"
          aria-modal="true"
          :aria-labelledby="`${dialogId}-judul`"
          class="w-full max-w-md whitespace-normal rounded-panel bg-white p-6 text-left shadow-float sm:p-8"
        >
          <span
            aria-hidden="true"
            class="grid size-12 place-items-center rounded-full bg-navy-50 text-navy-900 ring-1 ring-inset ring-navy-200/80"
          >
            <UiIcon name="key" class="size-5" />
          </span>
          <h2
            :id="`${dialogId}-judul`"
            class="mt-5 text-xl font-bold tracking-heading text-navy-950"
          >
            Reset kata sandi
          </h2>
          <p class="mt-1.5 text-sm leading-relaxed text-navy-600">
            Atur kata sandi baru untuk <strong class="font-semibold text-navy-950">{{ props.nama }}</strong>.
            Semua sesi login aktif akun ini akan otomatis keluar.
          </p>

          <form class="mt-5 space-y-4" @submit.prevent="handleResetSubmit">
            <AdminPesanAksi v-if="resetResult" :result="resetResult" />

            <AdminTextField
              :id="`${dialogId}-pw`"
              v-model="resetPassword"
              name="password"
              type="password"
              label="Kata sandi baru"
              wajib
              :minlength="10"
              autocomplete="new-password"
              bantuan="Minimal 10 karakter. Sampaikan langsung ke pengurus yang bersangkutan."
            />

            <AdminTextField
              :id="`${dialogId}-pw-confirm`"
              v-model="resetConfirm"
              name="confirm_password"
              type="password"
              label="Ulangi kata sandi baru"
              wajib
              :minlength="10"
              autocomplete="new-password"
            />

            <div class="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                :class="buttonClasses('secondary')"
                :disabled="resetPending"
                @click="tutupReset"
              >
                {{ resetResult?.ok ? "Tutup" : "Batal" }}
              </button>
              <AdminSubmitButton :pending="resetPending">
                Simpan Sandi Baru
              </AdminSubmitButton>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>
