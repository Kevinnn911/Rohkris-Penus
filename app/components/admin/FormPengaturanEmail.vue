<!-- File: app/components/admin/FormPengaturanEmail.vue -->
<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";

import type { AdminActionResult, AdminMailSettingsView } from "#shared/types/admin";

const props = defineProps<{
  mailSettings: AdminMailSettingsView;
  defaultTestEmail?: string;
}>();

const emit = defineEmits<{
  updated: [];
}>();

function buildFormState(view: AdminMailSettingsView) {
  const useDb = view.hasDatabaseConfig || Boolean(view.db.smtp_host || view.db.mail_from);
  const src = useDb ? view.db : view.envSummary;
  return {
    mail_transport: (src?.mail_transport ?? "smtp") as "smtp" | "sendmail",
    mail_from: src?.mail_from ?? "",
    smtp_host: src?.smtp_host ?? "smtp.gmail.com",
    smtp_port: String(src?.smtp_port ?? 465),
    smtp_secure: src?.smtp_secure ?? true,
    smtp_user: src?.smtp_user ?? "",
    smtp_pass: "",
  };
}

const form = reactive(buildFormState(props.mailSettings));
const testEmailTo = ref(
  props.mailSettings.db.smtp_user ||
    props.mailSettings.envSummary?.smtp_user ||
    props.defaultTestEmail ||
    "",
);

const pending = ref(false);
const result = ref<AdminActionResult | null>(null);
const testPending = ref(false);
const testResult = ref<AdminActionResult | null>(null);

watch(
  () => props.mailSettings,
  (next) => {
    Object.assign(form, buildFormState(next));
    if (!testEmailTo.value) {
      testEmailTo.value =
        next.db.smtp_user || next.envSummary?.smtp_user || props.defaultTestEmail || "";
    }
  },
);

const err = computed(() =>
  result.value && !result.value.ok ? result.value.fieldErrors : undefined,
);

const statusSummary = computed(() => {
  if (props.mailSettings.source === "database") {
    return {
      label: "Aktif dari Panel Admin (Terenkripsi di Database)",
      tone: "success" as const,
      detail:
        "Konfigurasi ini langsung dipakai server tanpa perlu edit .env di VPS maupun restart PM2.",
    };
  }
  if (props.mailSettings.source === "env") {
    return {
      label: "Aktif dari .env Server",
      tone: "info" as const,
      detail:
        "Anda dapat menimpanya dari formulir di bawah jika ingin mengelola akun SMTP langsung lewat browser.",
    };
  }
  return {
    label: "Belum Dikonfigurasi",
    tone: "warning" as const,
    detail:
      "Isi akun Gmail dan App Password 16 huruf di bawah lalu simpan agar web otomatis mengirim konfirmasi & E-Tiket peserta.",
  };
});

function applyGmailPreset(port: 465 | 587) {
  form.mail_transport = "smtp";
  form.smtp_host = "smtp.gmail.com";
  form.smtp_port = String(port);
  form.smtp_secure = port === 465;
  if (form.smtp_user.trim() && !form.mail_from.trim()) {
    form.mail_from = `Rohkris SMK Plus Pelita Nusantara <${form.smtp_user.trim()}>`;
  }
}

function sinkronkanPengirimOtomatis() {
  const email = form.smtp_user.trim();
  if (email && email.includes("@") && !form.mail_from.trim()) {
    form.mail_from = `Rohkris SMK Plus Pelita Nusantara <${email}>`;
  }
  if (email && email.includes("@") && !testEmailTo.value.trim()) {
    testEmailTo.value = email;
  }
}

async function handleSave() {
  if (pending.value) return;
  pending.value = true;
  result.value = null;

  try {
    const res = await $fetch<AdminActionResult>("/api/admin/mail-settings", {
      method: "PUT",
      body: {
        mail_transport: form.mail_transport,
        mail_from: form.mail_from,
        smtp_host: form.smtp_host,
        smtp_port: Number(form.smtp_port) || 465,
        smtp_secure: form.smtp_secure,
        smtp_user: form.smtp_user,
        smtp_pass: form.smtp_pass,
      },
    });
    result.value = res;
    if (res.ok) {
      form.smtp_pass = "";
      if (!testEmailTo.value.trim() && form.smtp_user.includes("@")) {
        testEmailTo.value = form.smtp_user.trim();
      }
      emit("updated");
    }
  } catch (error) {
    result.value = {
      ok: false,
      message: parseAdminFetchError(
        error,
        "Pengaturan email gagal disimpan. Silakan coba lagi.",
      ).message,
    };
  } finally {
    pending.value = false;
  }
}

async function handleClearDbConfig(): Promise<AdminActionResult> {
  try {
    const res = await $fetch<AdminActionResult>("/api/admin/mail-settings", {
      method: "DELETE",
    });
    result.value = res;
    if (res.ok) {
      emit("updated");
    }
    return res;
  } catch (error) {
    return {
      ok: false,
      message: parseAdminFetchError(error, "Gagal menghapus pengaturan email panel.").message,
    };
  }
}

async function handleTestEmail() {
  if (testPending.value) return;
  const target = testEmailTo.value.trim();
  if (!target) {
    testResult.value = { ok: false, message: "Masukkan alamat email tujuan uji coba." };
    return;
  }

  testPending.value = true;
  testResult.value = null;

  try {
    const res = await $fetch<AdminActionResult>("/api/admin/mail-settings/test", {
      method: "POST",
      body: { to: target },
    });
    testResult.value = res;
  } catch (error) {
    testResult.value = {
      ok: false,
      message: parseAdminFetchError(
        error,
        "Gagal menjalankan uji kirim email. Silakan coba lagi.",
      ).message,
    };
  } finally {
    testPending.value = false;
  }
}
</script>

<template>
  <section aria-label="Pengaturan Email dan Uji Kirim" class="space-y-6">
    <form class="space-y-6" @submit.prevent="handleSave">
      <AdminFieldGroup
        judul="Pengaturan Email &amp; SMTP (Khusus Super Admin)"
        deskripsi="Atur akun Gmail atau server SMTP langsung dari panel ini tanpa perlu mengedit .env di VPS. Kata sandi SMTP disimpan terenkripsi AES-256-GCM."
        ikon="mail"
      >
        <div
          class="flex flex-col gap-2 rounded-2xl border border-navy-200/80 bg-ivory-100/80 px-4 py-3.5 text-sm"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-medium text-navy-500">Status pengiriman email</span>
            <UiBadge :tone="statusSummary.tone" size="sm">
              {{ statusSummary.label }}
            </UiBadge>
          </div>
          <p class="text-xs leading-relaxed text-navy-600">
            {{ statusSummary.detail }}
          </p>
        </div>

        <div
          v-if="!props.mailSettings.canEncrypt"
          role="alert"
          class="rounded-2xl border border-danger-600/25 bg-danger-50 px-4 py-3 text-sm text-danger-700"
        >
          <code>ADMIN_SECRET_KEY</code> belum aktif pada server sehingga enkripsi kata sandi SMTP
          tidak tersedia.
        </div>

        <!-- Preset 1 klik untuk Gmail -->
        <div class="space-y-2">
          <p class="text-xs font-semibold text-navy-600">Preset cepat</p>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="pressable cursor-pointer rounded-full border border-navy-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-900 hover:border-navy-300 hover:bg-navy-50"
              @click="applyGmailPreset(465)"
            >
              Gmail (SSL 465 - Disarankan)
            </button>
            <button
              type="button"
              class="pressable cursor-pointer rounded-full border border-navy-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-900 hover:border-navy-300 hover:bg-navy-50"
              @click="applyGmailPreset(587)"
            >
              Gmail (STARTTLS 587)
            </button>
          </div>
        </div>

        <AdminTextField
          id="smtp_user"
          v-model="form.smtp_user"
          name="smtp_user"
          type="email"
          label="Email / Username SMTP"
          placeholder="rohkrissmkpluspnb@gmail.com"
          wajib
          autocomplete="off"
          bantuan="Alamat akun Gmail atau username SMTP pengirim."
          :error="err?.smtp_user"
          @blur="sinkronkanPengirimOtomatis"
        />

        <AdminTextField
          id="mail_from"
          v-model="form.mail_from"
          name="mail_from"
          label="Nama &amp; Alamat Pengirim (MAIL_FROM)"
          placeholder="Rohkris SMK Plus Pelita Nusantara <rohkrissmkpluspnb@gmail.com>"
          wajib
          bantuan="Untuk Gmail, pastikan alamat email di dalam tanda <...> sama dengan Email SMTP di atas."
          :error="err?.mail_from"
        />

        <AdminTextField
          id="smtp_pass"
          v-model="form.smtp_pass"
          name="smtp_pass"
          type="password"
          label="App Password / Kata Sandi SMTP"
          :wajib="!props.mailSettings.db.has_password"
          autocomplete="new-password"
          :placeholder="
            props.mailSettings.db.has_password
              ? 'Tersimpan terenkripsi - kosongkan bila tidak ingin mengganti'
              : 'Tempel 16 huruf App Password Gmail'
          "
          bantuan="Untuk Gmail, gunakan App Password 16 huruf dari Akun Google (bukan sandi login biasa). Spasi pemisah otomatis dibersihkan."
          :error="err?.smtp_pass"
        />

        <div class="grid gap-5 sm:grid-cols-2">
          <AdminTextField
            id="smtp_host"
            v-model="form.smtp_host"
            name="smtp_host"
            label="Host SMTP"
            placeholder="smtp.gmail.com"
            wajib
            :error="err?.smtp_host"
          />
          <AdminTextField
            id="smtp_port"
            v-model="form.smtp_port"
            name="smtp_port"
            type="number"
            label="Port SMTP"
            placeholder="465"
            wajib
            :error="err?.smtp_port"
          />
        </div>

        <label class="flex cursor-pointer items-start gap-3 rounded-2xl border border-navy-200/80 bg-ivory-100/50 px-4 py-3.5">
          <input
            v-model="form.smtp_secure"
            type="checkbox"
            class="mt-0.5 size-5 shrink-0 cursor-pointer accent-navy-950"
          >
          <span class="text-sm">
            <span class="block font-semibold text-navy-950">Gunakan SSL/TLS langsung (SMTP_SECURE)</span>
            <span class="mt-0.5 block text-xs leading-relaxed text-navy-600">
              Centang untuk port 465 (SSL). Hapus centang untuk port 587 (STARTTLS).
            </span>
          </span>
        </label>

        <AdminPesanAksi v-if="result" :result="result" />

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-5">
          <AdminTombolKonfirmasi
            v-if="props.mailSettings.hasDatabaseConfig"
            label="Hapus Konfigurasi Panel"
            ikon="trash"
            pesan-konfirmasi="Hapus pengaturan SMTP yang tersimpan di panel admin? Jika .env server tidak memiliki konfigurasi email, pengiriman email otomatis akan nonaktif."
            :on-konfirmasi="handleClearDbConfig"
            label-loading="Menghapus&#x2026;"
          />
          <span v-else />

          <AdminSubmitButton :pending="pending">
            <UiIcon name="check" class="size-4" />
            Simpan Pengaturan Email
          </AdminSubmitButton>
        </div>
      </AdminFieldGroup>
    </form>

    <!-- Panel Tes Kirim Email Langsung -->
    <div class="rounded-card border border-navy-200/80 bg-white p-5 sm:p-8">
      <div class="flex items-start gap-3.5">
        <span
          aria-hidden="true"
          class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80"
        >
          <UiIcon name="check" class="size-5" />
        </span>
        <div>
          <h3 class="text-lg font-bold tracking-heading text-navy-950">
            Uji Kirim Email
          </h3>
          <p class="mt-1 text-sm leading-relaxed text-navy-600">
            Kirim 1 email percobaan menggunakan pengaturan yang sudah tersimpan untuk memastikan
            koneksi VPS ke server SMTP berjalan lancar.
          </p>
        </div>
      </div>

      <div class="mt-5 space-y-4">
        <AdminPesanAksi v-if="testResult" :result="testResult" />

        <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div class="min-w-0 flex-1">
            <AdminTextField
              id="test_email_to"
              v-model="testEmailTo"
              name="test_email_to"
              type="email"
              label="Alamat email tujuan uji coba"
              placeholder="rohkrissmkpluspnb@gmail.com"
            />
          </div>
          <UiButton
            type="button"
            variant="secondary"
            size="lg"
            :disabled="testPending || !props.mailSettings.configured"
            class="sm:mb-px"
            @click="handleTestEmail"
          >
            <AdminPemutar v-if="testPending" />
            <UiIcon v-else name="mail" class="size-4" />
            {{ testPending ? "Mengirim\u2026" : "Tes Kirim Email" }}
          </UiButton>
        </div>

        <p v-if="!props.mailSettings.configured" class="text-xs text-navy-500">
          Simpan pengaturan SMTP di atas terlebih dahulu sebelum menjalankan uji kirim.
        </p>
      </div>
    </div>
  </section>
</template>
