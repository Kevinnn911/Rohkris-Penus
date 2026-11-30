<!-- File: app/app.vue -->
<script setup lang="ts">
const config = useRuntimeConfig();
const requestUrl = useRequestURL();

const configuredSiteUrl =
  typeof config.public.siteUrl === "string" ? config.public.siteUrl.trim() : "";
const siteUrl = (configuredSiteUrl || requestUrl.origin).replace(/\/+$/, "");
const defaultOgImage = `${siteUrl}/gedung-sekolah.jpg`;

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      "@id": `${siteUrl}/#organization`,
      name: "Rohkris SMK Penus",
      alternateName: [
        "Rohkris Penus",
        "Rohani Kristen SMK Penus",
        "Rohani Kristen SMK Plus Pelita Nusantara",
        "Rohkris Pelita Nusantara",
        "SMK Penus Rohkris",
      ],
      url: siteUrl,
      description:
        "Wadah pembinaan iman, persekutuan, dan pelayanan Rohani Kristen bagi siswa-siswi SMK Plus Pelita Nusantara (SMK Penus).",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Cibinong",
        addressRegion: "Jawa Barat",
        addressCountry: "ID",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: "Rohkris SMK Penus",
      alternateName: "Website Resmi Rohkris SMK Penus",
      publisher: {
        "@id": `${siteUrl}/#organization`,
      },
      inLanguage: "id-ID",
    },
  ],
};

useHead({
  htmlAttrs: {
    lang: "id",
  },
  bodyAttrs: {
    class: "font-sans antialiased",
  },
  titleTemplate: (title) =>
    title
      ? `${title} \u2014 Rohkris SMK Penus`
      : "Rohkris SMK Penus \u2014 Rohani Kristen SMK Plus Pelita Nusantara",
  meta: [
    {
      key: "viewport",
      name: "viewport",
      content: "width=device-width, initial-scale=1, viewport-fit=cover",
    },
    {
      key: "theme-color",
      name: "theme-color",
      content: "#f3f3f1",
    },
    {
      key: "description",
      name: "description",
      content:
        "Situs resmi Rohkris SMK Penus (Rohani Kristen SMK Plus Pelita Nusantara). Informasi lengkap jadwal ibadah, persekutuan doa, perayaan Natal, Paskah, retreat, dokumentasi, dan warta kegiatan siswa.",
    },
    {
      key: "keywords",
      name: "keywords",
      content:
        "rohkris smk penus, rohkris penus, rohani kristen smk penus, rohkris smk plus pelita nusantara, smk penus, smk plus pelita nusantara, smk penus bogor, smk penus cibinong, jadwal ibadah rohkris penus, kegiatan rohkris smk penus",
    },
    {
      key: "author",
      name: "author",
      content: "Rohkris SMK Penus",
    },
    {
      key: "creator",
      name: "creator",
      content: "Rohkris SMK Penus",
    },
    {
      key: "publisher",
      name: "publisher",
      content: "SMK Plus Pelita Nusantara",
    },
    {
      key: "robots",
      name: "robots",
      content:
        "index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1",
    },
    {
      key: "google-site-verification",
      name: "google-site-verification",
      content: "BpPAxO31Xed0nwf_d8nY3P9_lewbmbwgPK_AhoW95mU",
    },
    {
      key: "og:type",
      property: "og:type",
      content: "website",
    },
    {
      key: "og:locale",
      property: "og:locale",
      content: "id_ID",
    },
    {
      key: "og:url",
      property: "og:url",
      content: `${siteUrl}/`,
    },
    {
      key: "og:site_name",
      property: "og:site_name",
      content: "Rohkris SMK Penus",
    },
    {
      key: "og:title",
      property: "og:title",
      content: "Rohkris SMK Penus \u2014 Rohani Kristen SMK Plus Pelita Nusantara",
    },
    {
      key: "og:description",
      property: "og:description",
      content:
        "Situs resmi Rohkris SMK Penus (Rohani Kristen SMK Plus Pelita Nusantara). Informasi lengkap jadwal ibadah, persekutuan doa, perayaan Natal, Paskah, retreat, dan dokumentasi kegiatan.",
    },
    {
      key: "og:image",
      property: "og:image",
      content: defaultOgImage,
    },
    {
      key: "og:image:alt",
      property: "og:image:alt",
      content: "Rohkris SMK Plus Pelita Nusantara",
    },
    {
      key: "twitter:card",
      name: "twitter:card",
      content: "summary_large_image",
    },
    {
      key: "twitter:title",
      name: "twitter:title",
      content: "Rohkris SMK Penus \u2014 Rohani Kristen SMK Plus Pelita Nusantara",
    },
    {
      key: "twitter:description",
      name: "twitter:description",
      content:
        "Situs resmi Rohkris SMK Penus (Rohani Kristen SMK Plus Pelita Nusantara). Pusat informasi kegiatan rohani siswa.",
    },
    {
      key: "twitter:image",
      name: "twitter:image",
      content: defaultOgImage,
    },
  ],
  link: [
    { key: "canonical", rel: "canonical", href: `${siteUrl}/` },
    { rel: "author", href: siteUrl },
  ],
  script: [
    {
      key: "rohkris-json-ld",
      type: "application/ld+json",
      innerHTML: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
    },
  ],
});
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
