<!-- File: app/components/admin/FormPengaturan.vue -->
<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";

import type { AdminActionResult } from "#shared/types/admin";
import type { SiteSettings } from "#shared/types/db";

const props = defineProps<{
  settings: SiteSettings;
}>();

const emit = defineEmits<{
  saved: [result: AdminActionResult];
}>();

function buildInitialState(settings: SiteSettings) {
  return {
    site_tagline: settings.site_tagline ?? "",
    site_description: settings.site_description ?? "",
    school_info: settings.school_info ?? "",
    contact_email: settings.contact_email ?? "",
    contact_phone: settings.contact_phone ?? "",
    instagram_url: settings.instagram_url ?? "",
    youtube_url: settings.youtube_url ?? "",
    tiktok_url: settings.tiktok_url ?? "",
    whatsapp_url: settings.whatsapp_url ?? "",
    about_body: settings.about_body ?? "",
    about_vision: settings.about_vision ?? "",
    about_mission: settings.about_mission ?? "",
    about_values: settings.about_values ?? "",
    footer_note: settings.footer_note ?? "",
  };
}

const form = reactive(buildInitialState(props.settings));
const pending = ref(false);
const result = ref<AdminActionResult | null>(null);

watch(
  () => props.settings,
  (settings) => {
    Object.assign(form, buildInitialState(settings));
  },
);

const DESKRIPSI_SOSIAL = "Kosongkan bila belum ada. Wajib diawali https://";

const err = computed(() => (result.value && !result.value.ok ? result.value.fieldErrors : undefined));

async function handleSubmit() {
  if (pending.value) return;
  pending.value = true;
  result.value = null;

  try {
    const res = await $fetch<AdminActionResult>("/api/admin/settings", {
      method: "PUT",
      body: { ...form },
    });

    result.value = res;
    if (res.ok) {
      emit("saved", res);
    }
  } catch (err) {
    result.value = {
      ok: false,
      message: parseAdminFetchError(err, "Perubahan gagal disimpan. Silakan coba lagi.").message,
    };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form class="space-y-6" @submit.prevent="handleSubmit">
    <AdminFieldGroup
      judul="Identitas Situs"
      deskripsi="Kalimat pembuka dan keterangan yang mewakili Rohkris."
      ikon="home"
    >
      <AdminTextField
        id="site_tagline"
        v-model="form.site_tagline"
        name="site_tagline"
        label="Tagline"
        bantuan="Kalimat singkat di bawah judul beranda."
        :error="err?.site_tagline"
      />
      <AdminTextArea
        id="site_description"
        v-model="form.site_description"
        name="site_description"
        label="Deskripsi singkat"
        :rows="3"
        bantuan="Dipakai pada beranda, footer, dan metadata pencarian."
        :error="err?.site_description"
      />
      <AdminTextField
        id="school_info"
        v-model="form.school_info"
        name="school_info"
        label="Keterangan sekolah"
        :error="err?.school_info"
      />
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Kontak"
      deskripsi="Alamat yang dapat dihubungi pengunjung."
      ikon="mail"
    >
      <div class="grid gap-5 sm:grid-cols-2">
        <AdminTextField
          id="contact_email"
          v-model="form.contact_email"
          name="contact_email"
          label="Email kontak"
          type="email"
          :error="err?.contact_email"
        />
        <AdminTextField
          id="contact_phone"
          v-model="form.contact_phone"
          name="contact_phone"
          label="Telepon / WhatsApp"
          :error="err?.contact_phone"
        />
      </div>
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Media Sosial"
      :deskripsi="DESKRIPSI_SOSIAL"
      ikon="globe"
    >
      <div class="grid gap-5 sm:grid-cols-2">
        <AdminTextField
          id="instagram_url"
          v-model="form.instagram_url"
          name="instagram_url"
          label="Instagram"
          type="url"
          :error="err?.instagram_url"
        />
        <AdminTextField
          id="youtube_url"
          v-model="form.youtube_url"
          name="youtube_url"
          label="YouTube"
          type="url"
          :error="err?.youtube_url"
        />
        <AdminTextField
          id="tiktok_url"
          v-model="form.tiktok_url"
          name="tiktok_url"
          label="TikTok"
          type="url"
          :error="err?.tiktok_url"
        />
        <AdminTextField
          id="whatsapp_url"
          v-model="form.whatsapp_url"
          name="whatsapp_url"
          label="Tautan WhatsApp"
          type="url"
          :error="err?.whatsapp_url"
        />
      </div>
    </AdminFieldGroup>

    <AdminFieldGroup
      judul="Halaman Tentang"
      deskripsi="Profil, visi, misi, dan nilai Rohkris."
      ikon="book"
    >
      <AdminTextArea
        id="about_body"
        v-model="form.about_body"
        name="about_body"
        label="Profil Rohkris"
        :rows="8"
        bantuan="Mendukung Markdown."
        :error="err?.about_body"
      />
      <AdminTextArea
        id="about_vision"
        v-model="form.about_vision"
        name="about_vision"
        label="Visi"
        :rows="3"
        :error="err?.about_vision"
      />
      <AdminTextArea
        id="about_mission"
        v-model="form.about_mission"
        name="about_mission"
        label="Misi"
        :rows="3"
        :error="err?.about_mission"
      />
      <AdminTextArea
        id="about_values"
        v-model="form.about_values"
        name="about_values"
        label="Nilai"
        :rows="3"
        :error="err?.about_values"
      />
    </AdminFieldGroup>

    <AdminFieldGroup judul="Footer" ikon="file">
      <AdminTextField
        id="footer_note"
        v-model="form.footer_note"
        name="footer_note"
        label="Catatan footer"
        :error="err?.footer_note"
      />
    </AdminFieldGroup>

    <AdminBilahAksiForm :hasil="result" catatan="Perubahan tampil di website publik setelah disimpan.">
      <AdminSubmitButton :pending="pending">
        <UiIcon name="check" class="size-4" />
        Simpan Pengaturan
      </AdminSubmitButton>
    </AdminBilahAksiForm>
  </form>
</template>
