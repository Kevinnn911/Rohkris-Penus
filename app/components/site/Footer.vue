<!-- File: app/components/site/Footer.vue -->
<script setup lang="ts">
import { computed } from "vue";

import type { SiteSettings } from "#shared/types/db";
import type { UiIconName } from "#shared/types/ui";

const props = withDefaults(
  defineProps<{
    settings?: SiteSettings;
  }>(),
  {
    settings: () => ({}),
  },
);

const SOCIAL_ITEMS: ReadonlyArray<{
  key: "instagram_url" | "youtube_url" | "tiktok_url" | "whatsapp_url";
  label: string;
  icon: UiIconName;
}> = [
  { key: "instagram_url", label: "Instagram", icon: "instagram" },
  { key: "youtube_url", label: "YouTube", icon: "youtube" },
  { key: "tiktok_url", label: "TikTok", icon: "music" },
  { key: "whatsapp_url", label: "WhatsApp", icon: "chat" },
];

const JELAJAHI = [
  { href: "/kegiatan", label: "Kegiatan" },
  { href: "/jadwal", label: "Jadwal" },
  { href: "/dokumentasi", label: "Dokumentasi" },
  { href: "/berita", label: "Berita" },
  { href: "/tentang", label: "Tentang Rohkris" },
] as const;

const TEPI = "px-7 sm:px-10 lg:px-14";
const year = Math.max(2026, new Date().getFullYear());

const socials = computed(() =>
  SOCIAL_ITEMS.flatMap((item) => {
    const href = props.settings[item.key];
    return href ? [{ ...item, href }] : [];
  }),
);

const telHref = computed(() => {
  const raw = props.settings.contact_phone?.trim();
  if (!raw) return null;
  const cleaned = raw.replace(/[^+\d]/g, "");
  return cleaned.length >= 6 ? `tel:${cleaned}` : null;
});
</script>

<template>
  <footer class="mt-24 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:pb-5">
    <div class="mx-auto max-w-7xl overflow-hidden rounded-hero bg-navy-950 text-white/80">
      <!-- Ayat penutup: elemen rohani yang proporsional -->
      <div :class="cn('mx-auto max-w-6xl pt-14 sm:pt-16', TEPI)">
        <figure class="max-w-2xl border-l-2 border-gold-300 pl-5 sm:pl-7">
          <blockquote class="text-2xl font-semibold leading-[1.35] tracking-heading text-white text-pretty sm:text-[2rem] sm:leading-[1.3]">
            &ldquo;Kamu adalah terang dunia. Kota yang terletak di atas gunung tidak mungkin tersembunyi.&rdquo;
          </blockquote>
          <figcaption class="mt-5 text-sm font-medium text-gold-300">Matius 5:14</figcaption>
        </figure>
      </div>

      <div
        :class="
          cn(
            'mx-auto mt-14 grid max-w-6xl gap-12 border-t border-white/10 py-12 sm:py-14 md:grid-cols-12',
            TEPI,
          )
        "
      >
        <div class="md:col-span-5">
          <SiteBrand inverted />
          <p class="mt-2 text-xs text-white/50">Rohani Kristen SMK PLUS Pelita Nusantara</p>
          <p class="mt-5 max-w-sm text-sm leading-relaxed text-white/65">
            {{
              props.settings.site_description ??
                "Pusat informasi kegiatan Rohani Kristen SMK PLUS PELITA NUSANTARA."
            }}
          </p>
          <p v-if="props.settings.school_info" class="mt-3 max-w-sm text-sm text-white/55">
            {{ props.settings.school_info }}
          </p>

          <ul v-if="socials.length > 0" class="mt-6 flex flex-wrap gap-2" aria-label="Media sosial">
            <li v-for="item in socials" :key="item.key">
              <a
                :href="item.href"
                target="_blank"
                rel="noopener noreferrer"
                class="pressable grid size-11 place-items-center rounded-full bg-white/5 text-white ring-1 ring-inset ring-white/15 hover:bg-white/10 hover:text-gold-300"
              >
                <UiIcon :name="item.icon" class="size-5" />
                <span class="sr-only">{{ item.label }}</span>
              </a>
            </li>
          </ul>
        </div>

        <nav aria-label="Tautan halaman" class="md:col-span-3">
          <h2 class="text-sm font-semibold text-white">Jelajahi</h2>
          <ul class="mt-4 space-y-0.5 text-sm">
            <li v-for="item in JELAJAHI" :key="item.href">
              <NuxtLink
                :to="item.href"
                class="inline-flex min-h-10 items-center text-white/75 transition-colors hover:text-white"
              >
                {{ item.label }}
              </NuxtLink>
            </li>
          </ul>
        </nav>

        <div class="md:col-span-4">
          <h2 class="text-sm font-semibold text-white">Kontak</h2>
          <ul class="mt-4 space-y-1 text-sm">
            <li v-if="props.settings.contact_email">
              <a
                :href="`mailto:${props.settings.contact_email}`"
                class="inline-flex min-h-10 max-w-full items-center gap-2.5 text-white/75 transition-colors hover:text-white"
              >
                <UiIcon name="mail" class="size-4 shrink-0 text-white/50" />
                <span class="min-w-0 [overflow-wrap:anywhere]">{{ props.settings.contact_email }}</span>
              </a>
            </li>
            <li v-if="props.settings.contact_phone">
              <a
                v-if="telHref"
                :href="telHref"
                class="inline-flex min-h-10 max-w-full items-center gap-2.5 text-white/75 transition-colors hover:text-white"
              >
                <UiIcon name="phone" class="size-4 shrink-0 text-white/50" />
                <span class="min-w-0 [overflow-wrap:anywhere]">{{ props.settings.contact_phone }}</span>
              </a>
              <span v-else class="inline-flex min-h-10 items-center gap-2.5 text-white/75">
                <UiIcon name="phone" class="size-4 shrink-0 text-white/50" />
                <span class="min-w-0 [overflow-wrap:anywhere]">{{ props.settings.contact_phone }}</span>
              </span>
            </li>
            <li>
              <NuxtLink
                to="/kontak"
                class="group inline-flex min-h-10 items-center gap-1.5 font-semibold text-white transition-colors hover:text-gold-300"
              >
                Halaman kontak
                <UiIcon
                  name="arrow-up-right"
                  class="size-4 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>

      <div class="border-t border-white/10">
        <div
          :class="
            cn(
              'mx-auto flex max-w-6xl flex-col gap-2 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between',
              TEPI,
            )
          "
        >
          <p>&copy; {{ year }} Rohani Kristen SMK PLUS PELITA NUSANTARA.</p>
          <div class="flex items-center gap-4">
            <span v-if="props.settings.footer_note">{{ props.settings.footer_note }}</span>
            <NuxtLink to="/privasi" class="transition-colors hover:text-white">
              Kebijakan Privasi
            </NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </footer>
</template>
