<!-- File: app/layouts/admin.vue -->
<script setup lang="ts">
import { computed, ref } from "vue";

import type { UiIconName } from "#shared/types/ui";
import type { AdminAuthState } from "#shared/utils/admin-route-guard";

useHead({
  title: "Panel Admin",
  meta: [{ key: "robots", name: "robots", content: "noindex, nofollow, nocache" }],
});

const authState = useState<AdminAuthState | null>("admin-auth-state", () => null);
const requestHeaders = import.meta.server ? useRequestHeaders(["cookie"]) : undefined;

if (!authState.value?.admin) {
  try {
    authState.value = await $fetch<AdminAuthState>("/api/auth/me", {
      headers: requestHeaders,
    });
  } catch {
    authState.value = null;
  }
}

const admin = computed(() => authState.value?.admin ?? null);
const email = computed(() => authState.value?.email ?? null);

type AdminMenuItem = {
  href: string;
  label: string;
  exact: boolean;
  icon: UiIconName;
};

const BASE_MENU: readonly AdminMenuItem[] = [
  { href: "/admin", label: "Dashboard", exact: true, icon: "grid" },
  { href: "/admin/kegiatan", label: "Kegiatan", exact: false, icon: "calendar" },
  { href: "/admin/desain-tiket", label: "Desain Tiket", exact: false, icon: "ticket" },
  { href: "/admin/galeri", label: "Dokumentasi", exact: false, icon: "image" },
  { href: "/admin/berita", label: "Berita", exact: false, icon: "newspaper" },
  { href: "/admin/pengumuman", label: "Pengumuman", exact: false, icon: "megaphone" },
];

const menu = computed<readonly AdminMenuItem[]>(() => {
  const role = admin.value?.role;
  const items: AdminMenuItem[] = [...BASE_MENU];
  if (role === "super_admin" || role === "admin") {
    items.push({ href: "/admin/pengaturan", label: "Pengaturan", exact: false, icon: "settings" });
  }
  if (role === "super_admin") {
    items.push({ href: "/admin/akses", label: "Kelola Admin", exact: false, icon: "shield" });
  }
  items.push({ href: "/admin/akun", label: "Akun & Sandi", exact: true, icon: "key" });
  return items;
});

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  editor: "Editor",
};

const labelPeran = computed(() => {
  const role = admin.value?.role;
  if (!role) return "";
  return ROLE_LABEL[role] ?? role.replace("_", " ");
});

function inisial(nama: string): string {
  return (
    nama
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((kata) => kata.charAt(0))
      .join("")
      .toUpperCase() || "A"
  );
}

const route = useRoute();

function isNavActive(href: string, exact: boolean): boolean {
  return exact ? route.path === href : route.path === href || route.path.startsWith(`${href}/`);
}

const loggingOut = ref(false);

async function handleLogout() {
  if (loggingOut.value) return;
  loggingOut.value = true;
  try {
    await $fetch("/api/auth/logout", { method: "POST" });
  } finally {
    authState.value = null;
    loggingOut.value = false;
  }
  await navigateTo("/");
}
</script>

<template>
  <div class="min-h-dvh bg-ivory-100 lg:flex lg:gap-6 lg:p-5">
    <a
      href="#konten-admin"
      class="skip-link rounded-full bg-navy-950 px-4 py-2 text-sm font-medium text-white"
    >
      Lewati ke konten utama
    </a>

    <!-- Sidebar (desktop: kartu putih melayang) / header bertumpuk (ponsel) -->
    <header class="border-b border-navy-200/80 bg-white lg:sticky lg:top-5 lg:flex lg:h-[calc(100dvh-2.5rem)] lg:w-72 lg:shrink-0 lg:flex-col lg:rounded-panel lg:border lg:shadow-soft">
      <div class="flex items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-6 lg:block lg:px-6 lg:pb-4 lg:pt-6">
        <NuxtLink to="/admin" class="min-w-0 rounded-xl">
          <SiteBrand />
          <span class="sr-only">&mdash; Panel Admin, ke dashboard</span>
        </NuxtLink>
        <p class="mt-3 hidden lg:block">
          <span class="text-xs font-medium text-navy-500">Panel Admin</span>
        </p>

        <!-- Aksi ringkas di ponsel -->
        <div class="flex shrink-0 items-center gap-2 lg:hidden">
          <NuxtLink
            to="/"
            target="_blank"
            rel="noopener noreferrer"
            class="pressable grid size-11 place-items-center rounded-full bg-white text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50"
          >
            <UiIcon name="arrow-up-right" class="size-[1.125rem]" />
            <span class="sr-only">Lihat situs (tab baru)</span>
          </NuxtLink>
          <form @submit.prevent="handleLogout">
            <button
              type="submit"
              :disabled="loggingOut"
              class="pressable inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-navy-950 px-4 text-sm font-medium text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 max-[25rem]:px-0"
            >
              <UiIcon name="logout" class="size-4" />
              <span class="max-[25rem]:sr-only">Keluar</span>
            </button>
          </form>
        </div>
      </div>

      <!-- Identitas (ponsel) -->
      <p v-if="admin" class="truncate px-4 pb-3 text-xs text-navy-600 sm:px-6 lg:hidden">
        <span class="font-semibold text-navy-950">Panel Admin</span> &middot; {{ admin.display_name }}
        <template v-if="email"> &middot; {{ email }}</template> &middot;
        <span class="font-semibold text-navy-950">{{ labelPeran }}</span>
      </p>

      <nav
        aria-label="Navigasi admin"
        class="border-t border-navy-100 lg:flex-1 lg:overflow-y-auto lg:border-t-0"
      >
        <p class="hidden px-6 pb-2 text-sm font-medium text-navy-500 lg:block">Menu</p>
        <ul class="scrollbar-none flex gap-2 overflow-x-auto px-4 py-3 sm:px-6 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-4 lg:py-0">
          <li v-for="item in menu" :key="item.href" class="shrink-0">
            <NuxtLink
              :to="item.href"
              :aria-current="isNavActive(item.href, item.exact) ? 'page' : undefined"
              :class="
                cn(
                  'pressable group flex min-h-11 items-center gap-3 whitespace-nowrap rounded-full px-4 text-sm lg:min-h-10',
                  isNavActive(item.href, item.exact)
                    ? 'bg-gold-300 font-medium text-navy-950'
                    : 'bg-white text-navy-700 ring-1 ring-inset ring-navy-200 hover:bg-navy-50 hover:text-navy-950 lg:ring-0',
                )
              "
            >
              <UiIcon :name="item.icon" class="size-[1.125rem] shrink-0" />
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <!-- Kartu akun (desktop) -->
      <div v-if="admin" class="hidden p-4 lg:block">
        <div class="rounded-card border border-navy-200/80 bg-ivory-100 p-4">
          <div class="flex items-center gap-3">
            <span
              aria-hidden="true"
              class="grid size-11 shrink-0 place-items-center rounded-full bg-navy-950 text-sm font-semibold text-white"
            >
              {{ inisial(admin.display_name) }}
            </span>
            <div class="min-w-0 leading-tight">
              <p class="truncate text-sm font-semibold text-navy-950">{{ admin.display_name }}</p>
              <p v-if="email" class="mt-0.5 truncate text-xs text-navy-600">{{ email }}</p>
            </div>
          </div>
          <p class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-navy-800 ring-1 ring-inset ring-navy-200">
            <UiIcon name="shield" class="size-3.5" />
            {{ labelPeran }}
          </p>

          <div class="mt-4 grid grid-cols-2 gap-2">
            <NuxtLink
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              class="pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-medium text-navy-950 ring-1 ring-inset ring-navy-200 hover:bg-navy-50"
            >
              Lihat situs
              <UiIcon name="arrow-up-right" class="size-4" />
              <span class="sr-only">(tab baru)</span>
            </NuxtLink>
            <form @submit.prevent="handleLogout">
              <button
                type="submit"
                :disabled="loggingOut"
                class="pressable inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-navy-950 text-sm font-medium text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <UiIcon name="logout" class="size-4" />
                Keluar
              </button>
            </form>
          </div>
        </div>
      </div>
    </header>

    <main id="konten-admin" class="min-w-0 flex-1">
      <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-6 lg:py-8">
        <slot />
      </div>
    </main>
  </div>
</template>
