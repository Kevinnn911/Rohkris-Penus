<!-- File: app/components/site/Navbar.vue -->
<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";

const NAV_ITEMS = [
  { href: "/", label: "Beranda" },
  { href: "/kegiatan", label: "Kegiatan" },
  { href: "/jadwal", label: "Jadwal" },
  { href: "/dokumentasi", label: "Dokumentasi" },
  { href: "/berita", label: "Berita" },
  { href: "/tentang", label: "Tentang" },
] as const;

const MOBILE_NAV_ITEMS = [...NAV_ITEMS, { href: "/kontak", label: "Kontak" }] as const;

const route = useRoute();
const open = ref(false);
const scrolled = ref(false);

watch(
  () => route.fullPath,
  () => {
    open.value = false;
  },
);

function isActive(href: string): boolean {
  if (href === "/") return route.path === "/";
  return route.path.startsWith(href);
}

function onKeyDown(event: KeyboardEvent) {
  if (open.value && event.key === "Escape") {
    open.value = false;
  }
}

function onScroll() {
  scrolled.value = window.scrollY > 12;
}

onMounted(() => {
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("keydown", onKeyDown);
});

onUnmounted(() => {
  window.removeEventListener("scroll", onScroll);
  document.removeEventListener("keydown", onKeyDown);
});
</script>

<template>
  <header class="sticky top-0 z-40 px-3 pt-3 sm:px-5">
    <div
      :class="
        cn(
          'mx-auto max-w-7xl rounded-bar transition-[background-color,box-shadow] duration-200 ease-out',
          scrolled || open ? 'bg-white/85 shadow-float backdrop-blur-xl' : 'bg-transparent',
        )
      "
    >
      <nav
        class="flex h-16 items-center justify-between gap-4 px-4 sm:h-[4.5rem] sm:px-7"
        aria-label="Navigasi utama"
      >
        <NuxtLink to="/" class="rounded-xl">
          <SiteBrand />
          <span class="sr-only">&mdash; Beranda Rohani Kristen SMK PLUS Pelita Nusantara</span>
        </NuxtLink>

        <!-- Navigasi desktop: item aktif berupa pill kuning -->
        <ul class="hidden items-center gap-1 lg:flex">
          <li v-for="item in NAV_ITEMS" :key="item.href">
            <NuxtLink
              :to="item.href"
              :aria-current="isActive(item.href) ? 'page' : undefined"
              :class="
                cn(
                  'pressable block rounded-full px-3.5 py-1.5 text-md',
                  isActive(item.href)
                    ? 'bg-gold-300 font-medium text-navy-950'
                    : 'text-navy-700 hover:bg-navy-100 hover:text-navy-950',
                )
              "
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>

        <div class="flex items-center gap-2 sm:gap-4">
          <NuxtLink
            to="/kontak"
            :aria-current="isActive('/kontak') ? 'page' : undefined"
            class="hidden text-md text-navy-700 underline-offset-4 transition-colors hover:text-navy-950 hover:underline lg:inline"
          >
            Kontak
          </NuxtLink>
          <span class="hidden sm:contents">
            <NuxtLink
              to="/kegiatan?status=pendaftaran"
              :class="buttonClasses('primary', 'md', 'whitespace-nowrap font-semibold')"
            >
              Daftar Kegiatan
            </NuxtLink>
          </span>

          <!-- Tombol menu ponsel -->
          <button
            type="button"
            :aria-expanded="open"
            aria-controls="menu-ponsel"
            class="pressable inline-flex size-11 items-center justify-center rounded-full bg-white text-navy-950 shadow-soft ring-1 ring-navy-100 hover:bg-navy-50 lg:hidden"
            @click="open = !open"
          >
            <span class="sr-only">{{ open ? "Tutup menu navigasi" : "Buka menu navigasi" }}</span>
            <UiIcon :name="open ? 'close' : 'menu'" class="size-5" />
          </button>
        </div>
      </nav>

      <div
        v-if="open"
        id="menu-ponsel"
        class="px-3 pb-4 transition-[opacity,translate] duration-200 ease-out starting:-translate-y-1 starting:opacity-0 lg:hidden"
      >
        <ul class="grid gap-1 border-t border-navy-100 pt-3">
          <li v-for="item in MOBILE_NAV_ITEMS" :key="item.href">
            <NuxtLink
              :to="item.href"
              :aria-current="isActive(item.href) ? 'page' : undefined"
              :class="
                cn(
                  'pressable flex items-center justify-between rounded-2xl px-4 py-3.5 text-md',
                  isActive(item.href)
                    ? 'bg-gold-300 font-medium text-navy-950'
                    : 'text-navy-900 hover:bg-navy-50',
                )
              "
            >
              {{ item.label }}
              <UiIcon name="chevron-right" class="size-4 text-navy-400" />
            </NuxtLink>
          </li>
          <li class="pt-2 sm:hidden">
            <NuxtLink
              to="/kegiatan?status=pendaftaran"
              :class="buttonClasses('primary', 'lg', 'w-full font-semibold')"
            >
              Daftar Kegiatan
            </NuxtLink>
          </li>
        </ul>
      </div>
    </div>
  </header>
</template>
