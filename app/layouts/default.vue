<!-- File: app/layouts/default.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { SiteSettings } from "#shared/types/db";
import type { PublicBootstrapResponse } from "#shared/types/ui";

const { data } = await useAsyncData<PublicBootstrapResponse>(
  "site-bootstrap",
  () => $fetch<PublicBootstrapResponse>("/api/public/bootstrap"),
  {
    default: () => ({ configured: true, settings: {}, aboutBodyHtml: "" }),
  },
);

const settings = computed<SiteSettings>(() => data.value?.settings ?? {});
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <a href="#konten-utama" class="skip-link rounded-lg bg-navy-800 px-4 py-2 text-ivory-50">
      Lewati ke konten utama
    </a>
    <SiteNavbar />
    <main id="konten-utama" class="flex-1">
      <slot />
    </main>
    <SiteFooter :settings="settings" />
  </div>
</template>
