<!-- File: app/components/site/Navbar.vue -->
<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";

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
const headerShellRef = ref<HTMLDivElement | null>(null);
const desktopNavRef = ref<HTMLUListElement | null>(null);
const menuToggleRef = ref<HTMLButtonElement | null>(null);

const navIndicator = useSlidingIndicator(desktopNavRef);

function isActive(href: string): boolean {
  if (href === "/") return route.path === "/";
  return route.path.startsWith(href);
}

watch(
  () => route.fullPath,
  () => {
    open.value = false;
  },
);

watch(
  () => route.path,
  () => {
    navIndicator.onContainerLeave();
    nextTick(() => {
      navIndicator.syncActive();
    });
  },
  { flush: "post" },
);

function onKeyDown(event: KeyboardEvent) {
  if (open.value && event.key === "Escape") {
    open.value = false;
    nextTick(() => {
      menuToggleRef.value?.focus();
    });
  }
}

function onPointerDownOutside(event: PointerEvent) {
  if (!open.value) return;
  const target = event.target;
  if (headerShellRef.value && target instanceof Node && !headerShellRef.value.contains(target)) {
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
  document.addEventListener("pointerdown", onPointerDownOutside);
  nextTick(() => {
    navIndicator.syncActive();
  });
});

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("pointerdown", onPointerDownOutside);
  }
});
</script>

<template>
  <header class="sticky top-0 z-40 px-3 pt-3 sm:px-5">
    <div
      ref="headerShellRef"
      :class="
        cn(
          'relative mx-auto max-w-7xl rounded-bar transition-[background-color,box-shadow] duration-200 ease-out',
          scrolled || open ? 'bg-white/85 shadow-float backdrop-blur-xl' : 'bg-transparent',
        )
      "
    >
      <nav
        class="flex h-16 items-center justify-between gap-3 px-4 sm:h-[4.5rem] sm:px-6 xl:gap-4 xl:px-7"
        aria-label="Navigasi utama"
      >
        <NuxtLink to="/" class="shrink-0 rounded-xl">
          <SiteBrand />
          <span class="sr-only">&mdash; Beranda Rohani Kristen SMK PLUS Pelita Nusantara</span>
        </NuxtLink>

        <!-- Navigasi desktop: pil kuning 2D meluncur halus + ghost pill saat hover -->
        <ul
          ref="desktopNavRef"
          class="relative hidden items-center gap-0.5 lg:flex xl:gap-1"
          @mouseleave="navIndicator.onContainerLeave()"
        >
          <li aria-hidden="true" class="pointer-events-none absolute inset-0">
            <div
              class="kinetic-ghost-pill bg-navy-100/80"
              :style="navIndicator.ghostStyle.value"
            />
            <div
              class="kinetic-flying-pill bg-gold-300"
              :style="navIndicator.activeStyle.value"
            />
          </li>
          <li v-for="item in NAV_ITEMS" :key="item.href" class="relative z-10">
            <NuxtLink
              :to="item.href"
              :data-active="isActive(item.href) ? 'true' : 'false'"
              :aria-current="isActive(item.href) ? 'page' : undefined"
              :class="
                cn(
                  'pressable block whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm transition-colors duration-200 xl:px-3.5 xl:text-md',
                  isActive(item.href)
                    ? cn('font-medium text-navy-950', !navIndicator.ready.value && 'bg-gold-300')
                    : 'text-navy-700 hover:text-navy-950',
                )
              "
              @mouseenter="navIndicator.onItemEnter($event.currentTarget, isActive(item.href))"
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>

        <div class="flex shrink-0 items-center gap-2 sm:gap-3 xl:gap-4">
          <NuxtLink
            to="/kontak"
            :aria-current="isActive('/kontak') ? 'page' : undefined"
            :class="
              cn(
                'hidden whitespace-nowrap text-sm underline-offset-4 transition-colors hover:text-navy-950 hover:underline lg:inline xl:text-md',
                isActive('/kontak')
                  ? 'font-semibold text-navy-950 underline decoration-gold-400 decoration-2'
                  : 'text-navy-700',
              )
            "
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
            ref="menuToggleRef"
            type="button"
            :aria-expanded="open"
            aria-controls="menu-ponsel"
            class="pressable inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-white text-navy-950 shadow-soft ring-1 ring-navy-100 hover:bg-navy-50 lg:hidden"
            @click="open = !open"
          >
            <span class="sr-only">{{ open ? "Tutup menu navigasi" : "Buka menu navigasi" }}</span>
            <UiIcon
              :name="open ? 'close' : 'menu'"
              :class="cn('size-5 transition-transform duration-300 ease-out', open ? 'rotate-90' : 'rotate-0')"
            />
          </button>
        </div>
      </nav>

      <!-- Laci menu ponsel overlay agar tidak mendorong konten halaman dan tetap bisa digulir pada lanskap -->
      <div
        id="menu-ponsel"
        class="kinetic-drawer absolute inset-x-0 top-full mt-2 rounded-bar bg-white/95 shadow-float ring-1 ring-navy-100 backdrop-blur-xl lg:hidden"
        :data-open="String(open)"
        :aria-hidden="!open"
        :inert="!open"
      >
        <div class="kinetic-drawer-inner">
          <div class="max-h-[calc(100dvh-5.5rem)] overflow-y-auto px-3 py-3">
            <ul class="grid gap-1">
              <li
                v-for="(item, idx) in MOBILE_NAV_ITEMS"
                :key="item.href"
                class="kinetic-cascade-item"
                :style="{ transitionDelay: `${idx * 24}ms` }"
              >
                <NuxtLink
                  :to="item.href"
                  :tabindex="open ? 0 : -1"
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
              <li
                class="kinetic-cascade-item pt-2 sm:hidden"
                :style="{ transitionDelay: `${MOBILE_NAV_ITEMS.length * 24}ms` }"
              >
                <NuxtLink
                  to="/kegiatan?status=pendaftaran"
                  :tabindex="open ? 0 : -1"
                  :class="buttonClasses('primary', 'lg', 'w-full font-semibold')"
                >
                  Daftar Kegiatan
                </NuxtLink>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </header>
</template>
