# Rohkris Nuxt 4 Full Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the entire Rohkris SMK Plus Pelita Nusantara web application (`31,855 LOC`, Next.js 16.4.6) to Nuxt 4 (Vue 3 + Nitro `node-server` for VPS) on isolated branch `feat/nuxt-migration` with 100% UI, URL, MySQL, security, and 1800px E-Ticket PNG parity.

**Architecture:** Develop inside an isolated git worktree (`feat/nuxt-migration` branched from `main` @ `93e4d65`) so Next.js `main` remains intact on port `3000` for side-by-side comparison. Reuse pure TypeScript business logic, MySQL queries (`mysql2/promise`), Zod schemas, SMTP mailer, and the 1800px PNG E-Ticket renderer across `shared/` and `server/utils/`, replace all 35 Next.js Server Actions + SSR data loads with H3/Nitro endpoints under `server/api/` and `server/routes/`, and convert all 37 pages + 41 React components 1:1 into Tailwind CSS v4 Vue 3 SFCs under `app/`.

**Tech Stack:** Nuxt 4 (`compatibilityVersion: 4`), Vue 3 (Composition API `<script setup lang="ts">`), Nitro (`node-server` preset), Tailwind CSS v4 (`@tailwindcss/vite`), `@nuxt/fonts` (`Poppins`), `@nuxt/eslint`, `mysql2/promise`, `zod` v4, `nodemailer`, `opentype.js`, `qrcode`, `jsqr`, `jpeg-js`, `@stacksjs/ts-webp`, `unified`/`remark`/`rehype`, Vitest v5, Node.js `>=20.19` (local `v20.20.2`).

**Spec:** `docs/superpowers/specs/2026-11-29-nuxt4-migration-design.md`

## Global Constraints

- Baseline `main` (`93e4d65`, Next.js `16.4.6`) MUST remain untouched throughout migration; all work runs in an isolated git worktree on branch `feat/nuxt-migration`.
- Target runtime: Node.js `>=20.19` (local `v20.20.2`), Nitro preset `node-server` producing `.output/server/index.mjs` for VPS deployment (PM2 / systemd + Nginx reverse proxy).
- Zero database schema changes: reuse `database/schema.sql`, `database/migrations/*`, and idempotent collective schema helper verbatim against existing MySQL 8 tables.
- Cookie & secret compatibility: gate cookie MUST stay `rohkris_admin_gate`, session cookie MUST stay `rohkris_sesi`, and E-Ticket HMAC-SHA256 MUST stay signed/verified with `ADMIN_SECRET_KEY`.
- Env backward compatibility: `server/utils/env.ts` MUST read `NUXT_PUBLIC_SITE_URL` -> fallback `NEXT_PUBLIC_SITE_URL` -> fallback `SITE_URL` -> fallback `https://rohkrissmkpluspnb.biz.id` (prod) / `http://localhost:3000` (dev), plus existing `DATABASE_*`, `ADMIN_SECRET_KEY`, `UPLOAD_DIR`, `FORM_UPLOAD_DIR`, and `MAIL_*` / `SMTP_*`.
- Public image rendering: use standard `<img>` (`loading="lazy"`, `decoding="async"`) for `/uploads/**` (NO `@nuxt/image` / `sharp` native binary dependency).
- Layout 1:1 parity: `/tiket/[code]` MUST use `layouts/default.vue` (Navbar + Footer hidden only under `@media print`); `layouts/blank.vue` is strictly for `/admin/login`.
- Zero UI library bloat: NO Pinia, NO Nuxt UI / Vuetify; pure Tailwind CSS v4 (`app/assets/css/main.css`) + native Vue Composition API.
- Zero emoji or decorative Unicode in `.ts`, `.vue`, `.js`, `.css` source files; preserve legitimate Indonesian UI/SEO typography via HTML entities (`&mdash;`, `&copy;`, `&middot;`, `&hellip;`, `&ldquo;`, `&rdquo;`) in `.vue` templates and `\uXXXX` escapes (`\uFEFF`, `\u2014`) in `.ts` strings.
- Zero TypeScript errors (`npx nuxi typecheck`), zero ESLint errors/warnings (`npm run lint`), all 154+ Vitest unit tests + new Nuxt security/API tests passing (`npm test`), and clean `npm run build` (`exit code 0`).

## Review Focus

1. **Unauthenticated `/admin` & `/admin/login` probe without `rohkris_admin_gate` cookie:** MUST return HTTP `404` (never `302` to login or `401`), while `/admin?key=<valid>` redirects to `/admin/gate/<key>` respecting `x-forwarded-host`/`x-forwarded-proto` from VPS reverse proxy. *(Pinned in Task 2)*
2. **Legacy E-Ticket QR & `/tiket/[code]?sig=...` + `.output/public` asset lookup:** Pre-migration HMAC signatures signed with `ADMIN_SECRET_KEY` MUST verify cleanly, and `renderTicketPng` MUST resolve `public/fonts/ticket/*` and `public/tickets/*` from both dev (`process.cwd()/public`) and VPS production build (`.output/public`). *(Pinned in Task 1 & Task 2)*
3. **Upload path traversal & private `FORM_UPLOAD_DIR` isolation:** `/uploads/..%2Fform-uploads/...` and non-image magic bytes MUST return `404` with `nosniff` + `sandbox` CSP, while `/admin/kegiatan/:id/respons/berkas/:fileId` MUST reject unauthenticated requests. *(Pinned in Task 2)*
4. **Cross-origin CSRF on admin mutations & oversized `>5 MB` uploads:** Mutating `POST`/`PUT`/`PATCH`/`DELETE` requests to `/api/admin/**` with mismatched `Origin` MUST return `403`, and multipart image uploads `>5 MB` MUST fail cleanly with `400`/`413`. *(Pinned in Task 3)*
5. **SSR cookie forwarding on `/admin/**` & dynamic forms:** Server-side `useFetch` in `admin.vue` / admin pages MUST forward incoming `cookie` headers via `useRequestHeaders(["cookie"])` so authenticated page loads render directly in SSR without false `404` or redirect loops. *(Pinned in Task 4 & Task 9)*

---

### Task 1: Isolated Worktree, Nuxt 4 Foundation, & Shared/Server Core Port (154 Unit Tests Green)

**Files:**
- Create: worktree `../Rohkris-nuxt` on branch `feat/nuxt-migration`
- Modify: `package.json`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`
- Create: `nuxt.config.ts`, `app/assets/css/main.css`
- Create: `shared/types/{db,forms}.ts`
- Create: `shared/utils/{cn,date,status,images,validation}.ts`, `shared/utils/forms/{branching,builder-reducer,collective,definition-schema,display,ids,summary,validate-answers,whatsapp}.ts`, `shared/utils/tickets/{code128,constants,designs,scanner-client,visual}.ts`
- Create: `server/utils/{env,markdown,uploads}.ts`, `server/utils/db/{index,ensure-collective-schema}.ts`, `server/utils/data/{public,admin,forms}.ts`, `server/utils/email/mailer.ts`, `server/utils/forms/{csv,email-template,files,rate-limit,storage,token}.ts`, `server/utils/tickets/{canvas2d,data,email-assets,png,qr,render-ticket-png,sync,ticket-code}.ts`
- Modify: all 11 files in `tests/unit/*.test.ts` (update import aliases to `shared/` and `server/utils/`)

**Interfaces:**
- Consumes: Existing SQL schema (`database/`), static assets (`public/`), and pure logic from `lib/` on `main`.
- Produces:
  - `resolvePublicAssetPath(relSegments: string[]): string` in `server/utils/tickets/canvas2d.ts` (checks `.output/public/...` then `process.cwd()/public/...`).
  - `getSiteUrl(): string`, `getDatabaseConfig(): DatabaseConfig`, `isDatabaseConfigured(): boolean`, `getAdminSecretKey(): string`, `getUploadDir(): string`, `getFormUploadDir(): string`, `getMailConfig(): MailConfig | null` in `server/utils/env.ts`.
  - All pure types/helpers in `shared/types/*` and `shared/utils/*` preserving exact existing function names & signatures (`cn`, `formatTanggal*`, `hitungStatusEvent`, `perluTanpaOptimasi`, `eventSchema`, `formSettingsSchema`, `builderReducer`, `renderTicketPng`, `buildQrPayload`, `verifyScannedQrSignature`, `decodeTicketFromImageData`, etc.).

- [ ] **Step 1: Create isolated git worktree on branch `feat/nuxt-migration`**
  Run from `c:\Best Project\Rohkris`:
  `git worktree add -b feat/nuxt-migration "c:\Best Project\Rohkris-nuxt" main`
  Copy `.env.local` (untracked) into `c:\Best Project\Rohkris-nuxt\.env.local` for local dev/test against MySQL. Verify `git -C "c:\Best Project\Rohkris" branch --show-current` is still `main`.
- [ ] **Step 2: Configure Nuxt 4 dependencies & tooling (`package.json`, `nuxt.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`)**
  - Update `package.json`: scripts `dev` (`nuxt dev --port 3001`), `build` (`nuxt build`), `preview` (`node .output/server/index.mjs`), `start` (`node .output/server/index.mjs`), `postinstall` (`nuxt prepare`), `typecheck` (`nuxt typecheck`), `lint` (`eslint .`), `test` (`vitest run`), `admin:buat` (`node scripts/buat-admin.mjs`).
  - Install `nuxt@^4`, `vue`, `vue-router`, `@tailwindcss/vite`, `@nuxt/fonts`, `@nuxt/eslint`; remove `next`, `react`, `react-dom`, `react-hook-form`, `@hookform/resolvers`, `eslint-config-next`, `@types/react`, `@types/react-dom`. Keep `mysql2`, `nodemailer`, `zod`, `opentype.js`, `qrcode`, `jsqr`, `jpeg-js`, `@stacksjs/ts-webp`, `clsx`, `unified`, `remark-*`, `rehype-*`, `tailwindcss`, `typescript`, `vitest`.
  - Write `nuxt.config.ts`: `compatibilityDate`, `future: { compatibilityVersion: 4 }`, `css: ["~/assets/css/main.css"]`, `vite: { plugins: [tailwindcss()] }`, `modules: ["@nuxt/fonts", "@nuxt/eslint"]`, `fonts: { families: [{ name: "Poppins", provider: "google", weights: [300, 400, 500, 600, 700] }] }`, `nitro: { preset: "node-server", externals: { external: ["mysql2", "nodemailer"] }, routeRules: { "/": { swr: 300 }, "/berita": { swr: 300 }, "/jadwal": { swr: 300 }, "/dokumentasi": { swr: 300 }, "/kontak": { swr: 600 }, "/tentang": { swr: 600 }, "/privasi": { swr: 3600 }, "/sitemap.xml": { swr: 3600 }, "/admin/**": { headers: { "cache-control": "private, no-store, max-age=0" } } } }`.
  - Configure `vitest.config.ts` with aliases `#shared` -> `./shared`, `~` -> `./app`, `~~` -> `./`, `@` -> `./`.
- [ ] **Step 3: Port `app/assets/css/main.css` (1:1 from `app/globals.css`)**
  Copy all `@theme` tokens (`navy`, `ivory`, `gold`, `sage`, status colors, radii, shadows, easing curves, `.prose-rohkris`, `@media print` `#e-tiket-card`), binding `--font-sans` & `--font-display` to `"Poppins", ui-sans-serif, system-ui, sans-serif`. Ensure zero emoji/decorative Unicode.
- [ ] **Step 4: Port `shared/` and pure `server/utils/` modules (excluding `server/utils/auth/` HTTP adapters)**
  - Remove `"server-only"` Next.js sentinel imports; rely on Nuxt 4 strict `server/` isolation.
  - Replace `next/cache` imports in `server/utils/data/public.ts` with clean Nitro/plain async functions (caching handled via Nitro `routeRules` / `defineCachedFunction` where appropriate).
  - Add `resolvePublicAssetPath(relSegments)` in `server/utils/tickets/canvas2d.ts` so fonts & ticket backgrounds load seamlessly from both `.output/public` and `process.cwd()/public`.
  - Keep `ADMIN_SECRET_KEY` as the sole HMAC key in `server/utils/tickets/ticket-code.ts`.
  - Preserve `CSV_BOM = "\uFEFF"` and ASCII-clean Unicode escapes in `.ts` files.
- [ ] **Step 5: Update existing 11 Vitest unit tests & add asset-path fallback test**
  Update imports in `tests/unit/*.test.ts` to `#shared/...` and `~~/server/utils/...` (keeping `gate.test.ts` testing `server/utils/auth/gate-crypto.ts`), and add a test in `tests/unit/ticket-designs.test.ts` asserting `resolvePublicAssetPath(["tickets", "etiket-natal-bg.jpg"])` resolves an existing readable file.
- [ ] **Step 6: Verify 154+ unit tests pass and commit**
  Run in `c:\Best Project\Rohkris-nuxt`: `npm test`
  Expected: `11 passed (11)`, `155+ passed (155+)`.
  Commit: `chore(nuxt): scaffold Nuxt 4 worktree and port shared/server core modules`.

---

### Task 2: Security Middleware, H3 Auth/Gate/Session Layer, & Non-API Binary/SEO Routes

**Files:**
- Create: `server/utils/auth/{gate-crypto,gate,password,session,guard,csrf}.ts`
- Create: `server/middleware/01.security-and-gate.ts`
- Create: `server/routes/admin/gate/[key].get.ts`
- Create: `server/routes/admin/desain-tiket/preview.get.ts`
- Create: `server/routes/admin/kegiatan/[id]/respons/csv.get.ts`
- Create: `server/routes/admin/kegiatan/[id]/respons/berkas/[fileId].get.ts`
- Create: `server/routes/tiket/[code]/png.get.ts`
- Create: `server/routes/uploads/[...path].get.ts`
- Create: `server/routes/robots.txt.get.ts`, `server/routes/sitemap.xml.get.ts`
- Create: `server/api/auth/{me.get,login.post,logout.post}.ts`
- Test: `tests/unit/nuxt-security-routes.test.ts`

**Interfaces:**
- Consumes: `server/utils/env.ts`, `server/utils/db/index.ts`, `server/utils/tickets/*`, `server/utils/forms/{csv,storage}.ts`, `shared/utils/validation.ts` (`detectImageType`).
- Produces:
  - `hasAdminGateAccess(event: H3Event): boolean`, `setAdminGateCookie(event: H3Event, key: string): boolean`, `clearAdminGateCookie(event: H3Event): void` (`GATE_COOKIE_NAME = "rohkris_admin_gate"`).
  - `createSession(event: H3Event, adminId: string): Promise<void>`, `getSessionAdminId(event: H3Event): Promise<string | null>`, `destroySession(event: H3Event): Promise<void>`, `getClientIp(event: H3Event): string`, `isLoginThrottled(email: string, ip: string): Promise<boolean>`, `recordLoginAttempt(email: string, ip: string, success: boolean): Promise<void>` (`SESSION_COOKIE = "rohkris_sesi"`).
  - `getAdminContext(event: H3Event): Promise<AdminContext | null>`, `requireAdminForApi(event: H3Event): Promise<AdminContext>` (throws 401), `requireSuperAdminForApi(event: H3Event): Promise<AdminContext>` (throws 403), `assertSameOrigin(event: H3Event): void` (throws 403 on mismatched `Origin`).
  - `getPublicOrigin(event: H3Event): string` (respects `x-forwarded-host` & `x-forwarded-proto`).
  - `GET /api/auth/me` -> `{ configured: boolean; hasGate: boolean; admin: AdminUser | null; email: string | null }`.

- [ ] **Step 1: Write failing security & route tests (`tests/unit/nuxt-security-routes.test.ts`)**
  Test:
  1. `assertSameOrigin` allows matching host/origin and throws `403` for cross-origin `Origin: https://evil.example`.
  2. `getPublicOrigin` respects `x-forwarded-proto: https` + `x-forwarded-host: rohkrissmkpluspnb.biz.id` and ignores `0.0.0.0`.
  3. `shouldBlockAdminPageRequest({ pathname, hasSession, hasGate, hasValidKeyQuery })` returns `404` for `/admin` and `/admin/login` without gate/session, allows `/admin/gate/<key>`, and triggers redirect for `/admin?key=<key>`.
  4. `resolveSafeUploadTarget(uploadDir, segments)` rejects `..`, `.hidden`, backslashes, and escapes outside `UPLOAD_DIR` (including sibling `FORM_UPLOAD_DIR`).
  5. `SECURITY_HEADERS` includes `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/unit/nuxt-security-routes.test.ts` -> Expected: FAIL (modules not created yet).
- [ ] **Step 3: Implement H3 auth/gate/session/CSRF utilities & `server/middleware/01.security-and-gate.ts`**
  - Port `gate-crypto.ts`, `password.ts`, `gate.ts`, `session.ts`, `guard.ts`, `csrf.ts` to H3 `event`.
  - Middleware sets `SECURITY_HEADERS`, strips `X-Powered-By`, sets `Cache-Control: private, no-store, max-age=0` on `/admin/**` & `/api/admin/**`, redirects `/admin*?key=...` -> `/admin/gate/<encodedKey>`, and throws `createError({ statusCode: 404, statusMessage: "Not Found" })` for non-gate `/admin/**` page requests that lack both an active session and valid `rohkris_admin_gate` cookie.
- [ ] **Step 4: Implement all 8 `server/routes/` endpoints & `/api/auth/{me,login,logout}`**
  - Port exact logic from `app/admin/gate/[key]/route.ts`, `app/(admin-protected)/admin/desain-tiket/preview/route.ts`, `csv/route.ts`, `berkas/[fileId]/route.ts`, `tiket/[code]/png/route.ts`, `uploads/[...path]/route.ts`, `robots.ts`, `sitemap.ts`, and `lib/actions/auth.ts`.
  - `POST /api/auth/login` verifies gate (cookie or body `secretKey`), checks `isLoginThrottled`, verifies `scrypt` password, records attempt, creates `rohkris_sesi` cookie, returns `{ ok: true }` or `{ ok: false, message }`.
- [ ] **Step 5: Verify tests pass and commit**
  Run: `npm test` -> Expected: all 12 test files pass (100%).
  Commit: `feat(server): port H3 auth, gate middleware, and binary/SEO routes`.

---

### Task 3: Public & Admin REST API Endpoints (All 35 Server Actions -> Nitro `server/api/`)

**Files:**
- Create: `server/api/public/{bootstrap.get,home.get,jadwal.get,dokumentasi.get}.ts`
- Create: `server/api/public/events/{index.get,[slug].get}.ts`
- Create: `server/api/public/berita/{index.get,[slug].get}.ts`
- Create: `server/api/public/forms/{[slug].get,[eventId]/submit.post,edit/[token].get,edit/[token].post}.ts`
- Create: `server/api/public/tickets/[code].get.ts`
- Create: `server/api/admin/dashboard.get.ts`
- Create: `server/api/admin/events/{index.get,index.post,[id].get,[id].patch,[id].delete,[id]/status.patch,[id]/featured.patch,[id]/ticket-design.patch,[id]/form.get,[id]/form.put,[id]/responses.get,[id]/responses.delete,[id]/responses/[responseId].delete,[id]/tickets.get}.ts`
- Create: `server/api/admin/tickets/{qr.post,preview-assets.post,inspect.post,[ticketId]/checkin.post,[ticketId]/members/[memberId]/checkin.post,[ticketId]/benefits/[benefitKey]/claim.post,[ticketId]/claim-all.post,[ticketId]/resend-email.post}.ts`
- Create: `server/api/admin/media/{index.get,index.post,upload.post,[id].get,[id].patch,[id].delete,[id]/status.patch}.ts`
- Create: `server/api/admin/news/{index.get,index.post,[id].get,[id].patch,[id].delete,[id]/status.patch}.ts`
- Create: `server/api/admin/announcements/{index.get,index.post,[id].get,[id].patch,[id].delete}.ts`
- Create: `server/api/admin/settings.{get,put}.ts`
- Create: `server/api/admin/admins/{index.get,index.post,[id]/status.patch,[id]/role.patch}.ts`
- Test: `tests/unit/nuxt-api-contracts.test.ts`

**Interfaces:**
- Consumes: `server/utils/auth/{guard,csrf}.ts`, `server/utils/data/{public,admin,forms}.ts`, `server/utils/tickets/*`, `server/utils/forms/*`, `server/utils/uploads.ts`, `shared/utils/validation.ts`.
- Produces: Consistent JSON mutation contract `{ ok: boolean; message?: string; id?: string; fieldErrors?: Record<string, string>; [extra] }` matching every existing Next.js `ActionResult`, `SimpanFormulirResult`, `KirimFormulirResult`, and scanner action return shape.

- [ ] **Step 1: Write failing API contract & upload validation helper tests (`tests/unit/nuxt-api-contracts.test.ts`)**
  Test multipart payload parsing helper (`parseMultipartToFormData` / size cap > `5 * 1024 * 1024` bytes returns error), `requireAdminForApi` throws `401` without session, `requireSuperAdminForApi` throws `403` for role `"editor"`, and `assertSameOrigin` blocks cross-origin mutations.
- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/unit/nuxt-api-contracts.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement shared multipart/request helper (`server/utils/http.ts`) & all `server/api/public/**` endpoints**
  Port read queries from `app/(public)/**` and submit/edit logic from `lib/actions/formulir-publik.ts` verbatim (rate limit, transactional ticket issuance, collective mode, private file uploads, email confirmation + CID PNG attachments).
- [ ] **Step 4: Implement all `server/api/admin/**` endpoints**
  Port all 9 remaining `lib/actions/*.ts` modules (`events`, `formulir-admin`, `scan-admin`, `media`, `news`, `announcements`, `settings`, plus admin read queries from `app/(admin-protected)/**`). Every mutating endpoint calls `assertSameOrigin(event)` + `requireAdminForApi(event)` (or `requireSuperAdminForApi(event)` for `/api/admin/admins/**`).
- [ ] **Step 5: Verify tests + typecheck pass and commit**
  Run: `npm test` and `npx nuxi typecheck` -> Expected: PASS (`0` TS errors).
  Commit: `feat(api): port all 35 Server Actions and SSR queries to Nitro server/api`.

---

### Task 4: Root App Shell, Shared UI Primitives, Layouts, & Core Site Components

**Files:**
- Create: `app/app.vue`, `app/error.vue`
- Create: `app/layouts/{default,admin,blank}.vue`
- Create: `app/middleware/{admin-auth,admin-login-gate}.ts`
- Create: `app/components/ui/{Badge,Button,Icons,States}.vue` (or individual icon components / unified `UiIcon.vue` + named wrappers matching `components/ui/Icons.tsx`)
- Create: `app/components/site/{Brand,Navbar,Footer,HeroBackdrop,PageHeader,EventCard,Kategori,KategoriFleksibel,Lightbox}.vue`
- Test: `tests/unit/nuxt-ssr-shell.test.ts`

**Interfaces:**
- Consumes: `GET /api/public/bootstrap`, `GET /api/auth/me`, `POST /api/auth/logout`, `shared/utils/{cn,date,status,images}.ts`.
- Produces:
  - Layouts `default`, `admin`, `blank` usable via `definePageMeta({ layout })`.
  - Middleware `admin-auth` (forwards SSR cookie header via `useRequestHeaders(["cookie"])`; throws `createError({ statusCode: 404 })` if `!hasGate && !admin`, redirects `/admin/login?error=unauthorized` if `hasGate && !admin`, redirects `/admin?error=forbidden` if `meta.requireSuperAdmin && admin.role !== "super_admin"`).
  - Middleware `admin-login-gate` (redirects `/admin` if logged in; throws `404` if `!hasGate && !hasValidKeyQuery`).
  - All UI & Site Vue components matching exact Tailwind v4 classes, ARIA attributes, and animations of their React counterparts.

- [ ] **Step 1: Write failing route-guard decision tests (`tests/unit/nuxt-ssr-shell.test.ts`)**
  Test `resolveAdminRouteDecision({ hasGate, adminRole, requireSuperAdmin, isLoginPage, hasValidKeyParam })` in `shared/utils/admin-route-guard.ts`: returns `"not_found"` when `!hasGate && !adminRole && !hasValidKeyParam`, `"redirect_login"` when `hasGate && !adminRole && !isLoginPage`, `"redirect_admin"` when `adminRole && isLoginPage`, `"redirect_forbidden"` when `requireSuperAdmin && adminRole !== "super_admin"`, and `"allow"` otherwise.
- [ ] **Step 2: Implement `shared/utils/admin-route-guard.ts`, `app/app.vue`, `app/error.vue`, `app/middleware/*`, and `app/layouts/*`**
  - `app/middleware/admin-auth.ts` and `app/middleware/admin-login-gate.ts` forward incoming cookies during SSR via `useRequestHeaders(["cookie"])` to `/api/auth/me` and apply `resolveAdminRouteDecision(...)`.
  - `app/app.vue`: sets `lang="id"`, `titleTemplate: "%s \u2014 Rohkris SMK Penus"`, full OG/Twitter/icon/Google verification metadata, `viewport-fit=cover`, `theme-color: #f3f3f1`, and JSON-LD `EducationalOrganization` + `WebSite` script.
  - `app/layouts/admin.vue`: exact sidebar/mobile header parity with `app/(admin-protected)/admin/layout.tsx`, `useHead({ meta: [{ name: "robots", content: "noindex, nofollow, nocache" }] })`, `POST /api/auth/logout` handler.
- [ ] **Step 3: Port UI primitives & Site components (`app/components/ui/*`, `app/components/site/*`)**
  - Port every SVG icon from `components/ui/Icons.tsx` cleanly (ASCII-only source, HTML entities in templates).
  - Port `Navbar.vue` (mobile drawer, active state), `Footer.vue`, `HeroBackdrop.vue` (`/gedung-sekolah.jpg` full-bleed & bottom blend), `PageHeader.vue`, `EventCard.vue`, `Kategori.vue`, `KategoriFleksibel.vue`, `Lightbox.vue` (Escape key, prev/next keyboard nav).
- [ ] **Step 4: Verify tests, typecheck, lint, and ASCII check & commit**
  Run: `npx vitest run tests/unit/nuxt-ssr-shell.test.ts; npx nuxi typecheck; npm run lint` -> Expected: PASS (`0` errors/warnings).
  Commit: `feat(ui): port Nuxt 4 app shell, layouts, middleware, and site components`.

---

### Task 5: Public Pages & Public E-Ticket View (`/` through `/tiket/[code]`)

**Files:**
- Create: `app/components/tiket/{KartuETiket,AksiUnduhTiket}.vue`
- Create: `app/pages/index.vue`
- Create: `app/pages/kegiatan/{index,[slug]/index}.vue`
- Create: `app/pages/{jadwal,dokumentasi,tentang,kontak,privasi}.vue`
- Create: `app/pages/berita/{index,[slug]}.vue`
- Create: `app/pages/tiket/[code].vue`

**Interfaces:**
- Consumes: All `GET /api/public/**` endpoints, `app/layouts/default.vue`, `app/components/site/*`, `/tiket/[code]/png`.
- Produces: Full SSR-rendered public website + `/tiket/[code]` ticket display with PNG download (`/tiket/[code]/png?sig=...&download=1`), print/PDF button, and `KartuETiket.vue` (supporting `classic` & `natal` `v16` without URL footer).

- [ ] **Step 1: Port `KartuETiket.vue` and `AksiUnduhTiket.vue`**
  Match `components/tiket/KartuETiket.tsx` and `components/tiket/AksiUnduhTiket.tsx` 1:1 (including dual SMK Plus PNB + Rohkris logos, `ID TIKET`, `Tunjukkan QR saat registrasi`, `Ketua Pelaksana` signature block, `#e-tiket-card` print selector, and direct server PNG download).
- [ ] **Step 2: Port all 11 public pages (`index.vue` through `tiket/[code].vue`)**
  - Use `useAsyncData` / `useFetch` with exact query params (`kategori`, `status`, `bulan`, `halaman`, `sig`, etc.) and `useSeoMeta` per page.
  - Ensure `/tiket/[code].vue` uses default layout (`Navbar` + `Footer`), throws `createError({ statusCode: 404 })` on invalid/missing `sig`, and preserves `noindex` robots header on personal ticket URLs.
- [ ] **Step 3: Verify typecheck, lint, and live SSR check on port `3001` & commit**
  Run: `npx nuxi typecheck; npm run lint` -> Expected: `0` errors/warnings.
  Commit: `feat(public): port all public pages and E-Ticket viewer to Nuxt 4`.

---

### Task 6: Public Dynamic Registration & Edit Forms (`/kegiatan/[slug]/daftar` & `/ubah/[token]`)

**Files:**
- Create: `app/components/formulir/{InputPertanyaan,FormulirPublik}.vue`
- Create: `app/pages/kegiatan/[slug]/daftar/index.vue`
- Create: `app/pages/kegiatan/[slug]/daftar/ubah/[token].vue`

**Interfaces:**
- Consumes: `GET /api/public/forms/[slug]`, `POST /api/public/forms/[eventId]/submit`, `GET/POST /api/public/forms/edit/[token]`, `shared/utils/forms/{branching,collective,validate-answers,whatsapp}.ts`, `app/components/tiket/{KartuETiket,AksiUnduhTiket}.vue`.
- Produces: Complete multi-section interactive registration & edit-response experience (individual + collective representative roster rows + per-question file uploads + progress bar + conditional branching + WhatsApp invite CTA + instant E-Ticket cards).

- [ ] **Step 1: Port `InputPertanyaan.vue` and `FormulirPublik.vue`**
  Preserve every question type (`short_text`, `long_text`, `single_choice`, `multi_choice`, `dropdown`, `date`, `time`, `linear_scale`, `file_upload`, `info`), client-side pre-validation, multipart `FormData` submission via `$fetch`, edit mode, collective participant dynamic rows, and `LayarSelesai` ticket gallery.
- [ ] **Step 2: Port `daftar/index.vue` and `daftar/ubah/[token].vue`**
  Include `robots: noindex, nofollow` on `ubah/[token].vue` and friendly closed/full-quota/not-found states matching Next.js.
- [ ] **Step 3: Verify typecheck & lint and commit**
  Run: `npx nuxi typecheck; npm run lint` -> Expected: `0` errors/warnings.
  Commit: `feat(forms): port public dynamic registration and edit-response flows`.

---

### Task 7: Admin Auth, Dashboard, Content CRUD, Settings, & Access Management

**Files:**
- Create: `app/components/admin/{kelasTombol.ts,AksiAdmin.vue,Feedback.vue,Fields.vue,UnggahGambar.vue,SubNavKegiatan.vue,FormLogin.vue,FormEvent.vue,AksiEvent.vue,FormBerita.vue,AksiBerita.vue,FormMedia.vue,AksiMedia.vue,FormPengumuman.vue,AksiPengumuman.vue,FormPengaturan.vue,FormTambahAdmin.vue}`
- Create: `app/pages/admin/{login,index,akses,pengaturan}.vue`
- Create: `app/pages/admin/{berita,galeri,pengumuman}/{index,baru,[id]}.vue`
- Create: `app/pages/admin/kegiatan/{index,baru}.vue`, `app/pages/admin/kegiatan/[id].vue`, `app/pages/admin/kegiatan/[id]/index.vue`

**Interfaces:**
- Consumes: `app/layouts/{admin,blank}.vue`, `app/middleware/{admin-auth,admin-login-gate}.ts`, `server/api/auth/*`, `server/api/admin/{dashboard,events,media,news,announcements,settings,admins}/**`.
- Produces: Complete admin panel for Login, Dashboard stats, Events CRUD (including `ticket_design` selector & internal-form shortcut card), Media/Gallery CRUD + `UnggahGambar.vue` (`POST /api/admin/media/upload`), News CRUD, Announcements CRUD, Site Settings, and Super Admin Access Management.

- [ ] **Step 1: Port shared admin form controls & actions (`Fields.vue`, `Feedback.vue`, `AksiAdmin.vue`, `UnggahGambar.vue`, `SubNavKegiatan.vue`, `FormLogin.vue`)**
- [ ] **Step 2: Port Dashboard, Settings, Access (`super_admin`), & Login pages**
- [ ] **Step 3: Port Events, News, Gallery, and Announcements CRUD forms & pages**
  Use `app/pages/admin/kegiatan/[id].vue` with `<SubNavKegiatan />` + `<NuxtPage />` so sub-tabs (`Detail`, `Formulir`, `Respons`, `Tiket`, `Pindai QR`) share exact navigation layout.
- [ ] **Step 4: Verify typecheck & lint and commit**
  Run: `npx nuxi typecheck; npm run lint` -> Expected: `0` errors/warnings.
  Commit: `feat(admin): port admin auth, dashboard, content CRUD, and settings`.

---

### Task 8: Admin Form Builder, Responses Viewer, Ticket Management, Design Gallery, & Live QR/1D Scanner

**Files:**
- Create: `app/composables/{useFormBuilder,useTicketScanner}.ts`
- Create: `app/components/admin/formulir/{EditorPertanyaan,PembangunFormulir}.vue`
- Create: `app/components/admin/respons/{RingkasanRespons,ResponsIndividu,AksiRespons}.vue`
- Create: `app/components/admin/tiket/{GaleriDesainTiket,ManajemenTiket,PindaiTiket}.vue`
- Create: `app/pages/admin/desain-tiket.vue`
- Create: `app/pages/admin/kegiatan/[id]/{formulir,respons,tiket,scan}.vue`

**Interfaces:**
- Consumes: `shared/utils/forms/builder-reducer.ts`, `shared/utils/tickets/{designs,scanner-client}.ts`, `server/api/admin/events/[id]/{form,responses,tickets}`, `server/api/admin/tickets/**`, `/admin/desain-tiket/preview`, `/admin/kegiatan/[id]/respons/{csv,berkas/[fileId]}`.
- Produces:
  - Interactive Form Builder (sections, drag/reorder, branching rules, WhatsApp group invite config, collective registration settings, E-Ticket benefits & design config).
  - Response Viewer (summary charts, individual inspector, private file download, CSV export, single/bulk delete).
  - Ticket Design Gallery (`/admin/desain-tiket` with Single/Group toggle, zoom modal, PNG download, quick-apply to event).
  - Ticket Manager (search, filter, per-member group check-in, WhatsApp contact button, Server Backup Ticket modal, resend email).
  - Live Universal Scanner (`PindaiTiket.vue` with camera `BarcodeDetector` + `jsQR` + `Code-128B` fallback, camera flip, screenshot/image upload scan, USB Barcode Gun keyboard buffer, Web Audio feedback tones, `all_in_one` & `flexible` redemption, cross-event isolation).

- [ ] **Step 1: Implement `useFormBuilder.ts` + port `EditorPertanyaan.vue`, `PembangunFormulir.vue`, and `formulir.vue`**
- [ ] **Step 2: Port `RingkasanRespons.vue`, `ResponsIndividu.vue`, `AksiRespons.vue`, and `respons.vue`**
- [ ] **Step 3: Port `GaleriDesainTiket.vue`, `desain-tiket.vue`, `ManajemenTiket.vue`, and `tiket.vue`**
- [ ] **Step 4: Implement `useTicketScanner.ts` + port `PindaiTiket.vue` and `scan.vue`**
- [ ] **Step 5: Verify typecheck, lint, and tests & commit**
  Run: `npm test; npx nuxi typecheck; npm run lint` -> Expected: all pass (`0` errors/warnings).
  Commit: `feat(admin): port form builder, response viewer, ticket gallery, and live scanner`.

---

### Task 9: Legacy Next.js Cleanup, VPS Packaging, Full Verification, & 1:1 Visual Parity Audit

**Files:**
- Remove (in `feat/nuxt-migration` worktree only): legacy Next.js files (`next.config.ts`, `next-env.d.ts`, `postcss.config.mjs`, `proxy.ts`, `app/(admin-auth)/`, `app/(admin-protected)/`, `app/(public)/`, `app/admin/`, `app/uploads/`, `app/layout.tsx`, `app/globals.css`, `app/error.tsx`, `app/not-found.tsx`, `app/robots.ts`, `app/sitemap.ts`, `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`, root `components/`, root `lib/`, `scripts/pack-standalone.mjs`, `scripts/pack-build.ps1`)
- Create: `ecosystem.config.cjs` (PM2 VPS production process config)
- Modify: `.env.example`, `README.md` (VPS PM2 + Nginx reverse proxy deployment guide), `Analysis_Report.md` (append `[DONE]` migration record)

**Interfaces:**
- Consumes: Complete Nuxt 4 codebase from Tasks 1–8.
- Produces: Clean, production-built `.output/server/index.mjs` verified end-to-end against MySQL + side-by-side visual parity sign-off against `main` Next.js (`localhost:3000`).

- [ ] **Step 1: Remove obsolete Next.js/React/cPanel files from `feat/nuxt-migration` & add `ecosystem.config.cjs`**
  Ensure zero references to `next/*`, `react`, or `react-dom` remain anywhere in `package.json` or source files. Verify `public/icon.png`, `public/apple-icon.png`, and `public/favicon.ico` exist.
- [ ] **Step 2: Run full automated quality gates**
  Run in `c:\Best Project\Rohkris-nuxt`:
  1. Emoji / non-ASCII code audit across `app/`, `server/`, `shared/`, `tests/` (`0` violations).
  2. `npm test` -> Expected: `100%` passing (`154+` unit tests + new security/API tests).
  3. `npx nuxi typecheck` -> Expected: `0` errors.
  4. `npm run lint` -> Expected: `0` errors, `0` warnings.
  5. `npm run build` -> Expected: `.output/server/index.mjs` built cleanly (`exit code 0`).
- [ ] **Step 3: Boot `.output/server/index.mjs` on port `3001` against local MySQL & run live functional + 1:1 visual parity check**
  - Verify `HTTP 200` SSR HTML on `/`, `/kegiatan`, `/jadwal`, `/dokumentasi`, `/berita`, `/tentang`, `/kontak`, `/privasi`, `/robots.txt`, `/sitemap.xml`.
  - Verify `HTTP 404` on `/admin` and `/admin/login` without gate cookie; verify `/admin/gate/<key>` sets `rohkris_admin_gate` and opens login.
  - Verify `/admin/desain-tiket/preview?design=natal&mode=single` and `group` produce valid `1800x1037` PNGs identical to `main`.
  - Use Chrome DevTools browser verification comparing `localhost:3000` (Next.js `main`) vs `localhost:3001` (Nuxt 4 `.output`) across desktop and mobile viewports with zero console/hydration errors.
- [ ] **Step 4: Update `.env.example`, `README.md`, and `Analysis_Report.md` & commit**
  Commit: `chore(vps): finalize Nuxt 4 migration, remove Next.js artifacts, and add VPS PM2 config`.
