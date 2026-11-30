<!-- File: app/pages/privasi.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { PublicBootstrapResponse } from "#shared/types/ui";

const DAFTAR_ISI = [
  { id: "data-dikumpulkan", label: "Data yang kami kumpulkan" },
  { id: "penggunaan", label: "Penggunaan & penyimpanan" },
  { id: "hak-anda", label: "Hak Anda" },
  { id: "dokumentasi", label: "Dokumentasi kegiatan" },
  { id: "layanan-lain", label: "Tautan ke layanan lain" },
  { id: "pertanyaan", label: "Pertanyaan" },
] as const;

const PAGE_DESCRIPTION =
  "Kebijakan privasi website Rohani Kristen SMK PLUS PELITA NUSANTARA.";

const config = useRuntimeConfig();
const requestUrl = useRequestURL();
const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");

useHead({
  title: "Kebijakan Privasi",
  meta: [
    { key: "description", name: "description", content: PAGE_DESCRIPTION },
    {
      key: "og:title",
      property: "og:title",
      content: "Kebijakan Privasi \u2014 Rohkris SMK Penus",
    },
    { key: "og:description", property: "og:description", content: PAGE_DESCRIPTION },
    { key: "og:url", property: "og:url", content: `${siteUrl}/privasi` },
    {
      key: "twitter:title",
      name: "twitter:title",
      content: "Kebijakan Privasi \u2014 Rohkris SMK Penus",
    },
    { key: "twitter:description", name: "twitter:description", content: PAGE_DESCRIPTION },
  ],
  link: [{ key: "canonical", rel: "canonical", href: `${siteUrl}/privasi` }],
});

const { data } = await useAsyncData<PublicBootstrapResponse>(
  "site-bootstrap",
  () => $fetch<PublicBootstrapResponse>("/api/public/bootstrap"),
  {
    getCachedData: (key, nuxtApp) =>
      nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
    default: () => ({ configured: true, settings: {}, aboutBodyHtml: "" }),
  },
);

const settings = computed(() => data.value?.settings ?? {});
</script>

<template>
  <div>
    <SitePageHeader
      eyebrow="Informasi"
      title="Kebijakan Privasi"
      description="Cara website Rohkris memperlakukan data dan dokumentasi, dijelaskan dengan singkat dan terbuka."
      :breadcrumb="[{ href: '/', label: 'Beranda' }, { label: 'Kebijakan Privasi' }]"
    />

    <div class="mx-auto max-w-6xl px-4 pb-8 pt-16 sm:px-8 sm:pt-20">
      <div class="grid gap-8 lg:grid-cols-12 lg:gap-10">
        <aside class="lg:col-span-4">
          <div class="space-y-5 lg:sticky lg:top-28">
            <nav
              aria-label="Daftar isi"
              class="rounded-bar border border-navy-200/80 bg-white p-6"
            >
              <p class="text-sm font-semibold text-navy-950">Daftar Isi</p>
              <ol class="mt-3 space-y-0.5">
                <li v-for="(item, index) in DAFTAR_ISI" :key="item.id">
                  <a
                    :href="`#${item.id}`"
                    class="pressable group flex min-h-11 items-center gap-3 rounded-full px-2 text-sm text-navy-600 hover:bg-navy-50 hover:text-navy-950"
                  >
                    <span
                      aria-hidden="true"
                      class="grid size-7 shrink-0 place-items-center rounded-full bg-navy-100 text-xs font-semibold text-navy-950 tabular-nums transition-colors duration-200 group-hover:bg-navy-200"
                    >
                      {{ index + 1 }}
                    </span>
                    {{ item.label }}
                  </a>
                </li>
              </ol>
            </nav>

            <div class="flex gap-4 rounded-card border border-navy-200/80 bg-white p-5">
              <span
                aria-hidden="true"
                class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700 ring-1 ring-inset ring-navy-200/80"
              >
                <UiIcon name="shield" class="size-5" />
              </span>
              <p class="text-sm leading-relaxed text-navy-600">
                <strong class="font-semibold text-navy-950">Singkatnya:</strong> data pendaftaran
                hanya disimpan bila kegiatan memakai formulir di situs ini, hanya dilihat pengurus,
                dan tidak pernah dijual atau dibagikan.
              </p>
            </div>
          </div>
        </aside>

        <article class="rounded-panel border border-navy-200/80 bg-white px-6 py-8 sm:px-12 sm:py-12 lg:col-span-8">
          <div class="prose-rohkris text-navy-800 [&>h2:first-child]:mt-0! [&>h2]:scroll-mt-28">
            <h2 id="data-dikumpulkan">Data yang kami kumpulkan</h2>
            <p>
              Pendaftaran kegiatan dilakukan dengan salah satu dari dua cara, tergantung
              kegiatannya:
            </p>
            <ul>
              <li>
                <strong>Formulir di situs ini.</strong> Jawaban yang Anda isi (misalnya nama, kelas,
                nomor WhatsApp, alamat email, dan berkas yang Anda unggah) disimpan di server
                website Rohkris. Untuk mencegah penyalahgunaan, kami juga mencatat alamat IP dan
                jenis peramban saat formulir dikirim.
              </li>
              <li>
                <strong>Formulir luar</strong> seperti Google Forms. Tombol <em>Daftar Sekarang</em>
                {{ " " }}membawa Anda ke layanan tersebut, dan data yang Anda isi tunduk pada kebijakan
                privasi penyedia layanan itu. Website ini tidak menyimpannya.
              </li>
            </ul>
            <p>
              Selain itu, website ini tidak memasang pelacak iklan dan tidak meminta Anda membuat
              akun.
            </p>

            <h2 id="penggunaan">Penggunaan &amp; penyimpanan</h2>
            <p>
              Data pendaftaran hanya dipakai pengurus untuk menyelenggarakan kegiatan yang Anda
              daftari: mendata peserta, menghubungi Anda, dan mengatur kebutuhan acara. Data hanya
              dapat dilihat oleh pengurus yang memiliki akun panel admin, tidak ditampilkan di
              halaman publik, dan tidak pernah dijual atau dibagikan kepada pihak lain.
            </p>
            <p>
              Berkas yang Anda unggah disimpan di folder privat yang tidak dapat diakses publik.
              Pengurus menghapus data pendaftaran setelah tidak lagi dibutuhkan untuk kegiatan
              tersebut.
            </p>

            <h2 id="hak-anda">Hak Anda</h2>
            <p>
              Bila panitia mengizinkan, Anda akan menerima tautan pribadi untuk mengubah jawaban
              selama pendaftaran masih dibuka. Simpan tautan itu dan jangan dibagikan. Anda juga
              dapat meminta pengurus untuk melihat, memperbaiki, atau menghapus data pendaftaran
              Anda melalui kontak di bawah. Setiap formulir di situs ini meminta persetujuan Anda
              sebelum dikirim.
            </p>

            <h2 id="dokumentasi">Dokumentasi kegiatan</h2>
            <p>
              Foto dan video kegiatan yang ditampilkan pada halaman dokumentasi diunggah oleh
              pengurus Rohkris. Penggunaan dokumentasi yang memuat siswa mengikuti kebijakan
              sekolah dan persetujuan yang berlaku. Bila Anda keberatan atas sebuah dokumentasi
              yang menampilkan Anda, silakan hubungi pengurus agar materi tersebut ditinjau
              kembali.
            </p>

            <h2 id="layanan-lain">Tautan ke layanan lain</h2>
            <p>
              Beberapa kegiatan memakai layanan pihak ketiga, misalnya Google Forms atau Google
              Drive. Kami tidak mengendalikan praktik privasi layanan tersebut.
            </p>

            <h2 id="pertanyaan">Pertanyaan</h2>
            <p>
              Untuk pertanyaan terkait kebijakan ini, silakan hubungi pengurus Rohkris
              <template v-if="settings.contact_email">
                {{ " " }}melalui
                <a :href="`mailto:${settings.contact_email}`">{{ settings.contact_email }}</a>
              </template>
              <template v-else>
                {{ " " }}melalui kanal yang tercantum pada
                <NuxtLink to="/kontak">halaman Kontak</NuxtLink>
              </template>.
            </p>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>
