# Rancangan Migrasi Penuh Rohkris SMK Plus Pelita Nusantara: Next.js 16 ke Nuxt 4 (VPS)

**Tanggal:** 29 November 2026  
**Repositori:** `Kevinnn911/Rohkris-Penus` (baseline aman di branch `main` @ `93e4d65`)  
**Branch Migrasi:** `feat/nuxt-migration` (dikerjakan di git worktree terpisah agar `main` Next.js `16.4.6` tetap utuh selama proses migrasi)

---

## 1. Tujuan & Konteks (*Intent & Why*)

Menulis ulang (*full rewrite*) seluruh aplikasi web **Rohkris SMK Plus Pelita Nusantara** (`https://rohkrissmkpluspnb.biz.id`) dari **Next.js 16.4.6 (React 19 App Router)** ke **Nuxt 4 (Vue 3 + Nitro)** sesuai permintaan (*request*) untuk dijalankan di **VPS** (*Virtual Private Server*, Node.js `>=20.19` + MySQL 8 + reverse proxy Nginx/Caddy + PM2/systemd).

Selama dan sesudah migrasi, pengalaman pengunjung, panel admin, URL publik/admin, skema MySQL, serta keluaran E-Tiket PNG `1800 px` harus tetap **100% identik** tanpa perubahan tampilan atau regresi fitur.

---

## 2. Tujuan, Non-Tujuan, & Anti-Tujuan

### Tujuan (*Goals*)
1. **Kesetaraan Visual 1:1:** Seluruh halaman publik, halaman admin, tata letak responsif, animasi, token warna Tailwind CSS v4 (`@theme` dari `app/globals.css`), ikon SVG, dan font `Poppins` tampil identik piksel-demi-piksel dengan versi Next.js.
2. **Kesetaraan URL & SEO 100%:** Seluruh rute publik, rute admin, `/admin/gate/:key`, `/uploads/**`, `/tiket/:code`, `/tiket/:code/png`, `/robots.txt`, `/sitemap.xml`, ekspor CSV, dan unduhan berkas peserta tetap berada di path yang persis sama, termasuk meta Open Graph, Twitter Card, verifikasi Google, dan JSON-LD (`EducationalOrganization` + `WebSite`).
3. **Kompatibilitas Penuh Database & Storage:** Memakai skema MySQL yang sudah ada (`database/schema.sql`, seluruh berkas di `database/migrations/`, serta auto-migrasi idempoten kolektif) dan direktori penyimpanan `UPLOAD_DIR` / `FORM_UPLOAD_DIR` tanpa perubahan struktur tabel ataupun migrasi data.
4. **Kesetaraan Mesin E-Tiket & Pemindai:** Seluruh perender PNG `1800 px` (desain `classic` dan `natal` `v16` beserta logo sekolah & Rohkris, tanda tangan kaligrafi `Allison-Regular.ttf`, QR HMAC-SHA256, dan Barcode 1D ISO Code-128B), lampiran email CID, serta pemindai kamera/gambar/USB Gun bekerja identik 100%.
5. **Kesiapan Produksi VPS:** Build produksi Nitro (`node-server` preset -> `.output/server/index.mjs`) berjalan bersih di VPS dengan PM2/systemd, header keamanan lengkap, dan tanpa artefak/dependensi React maupun Next.js tersisa di branch Nuxt.
6. **Jaminan Kualitas Terukur:** Seluruh 11 berkas unit test (**154+ pengujian**) tetap lulus di Vitest, lulus `nuxi typecheck`, ESLint, `npm run build`, serta lulus uji visual dan alur end-to-end berdampingan dengan versi Next.js lokal.

### Non-Tujuan (*Non-Goals*)
- Tidak mengubah desain UI/UX, tata letak kartu E-Tiket, palet warna, atau salinan teks.
- Tidak menambah fitur produk baru di luar cakupan aplikasi Next.js `93e4d65`.
- Tidak mengubah skema tabel MySQL atau mengganti driver `mysql2/promise` menjadi ORM baru (tetap SQL eksplisit agar perilaku dan kinerja identik).
- Tidak memasang pustaka UI berat (Nuxt UI / Vuetify / Pinia) — tetap memakai Tailwind CSS v4 murni dan Vue 3 Composition API (`ref`, `computed`, `useState`, composables).

### Anti-Tujuan (*Anti-Goals*)
- Merusak atau menimpa branch `main` (Next.js `16.4.6`) sebelum versi Nuxt lolos seluruh verifikasi dan disetujui untuk di-*merge*.
- Membocorkan keberadaan panel login `/admin` saat cookie gerbang rahasia (`rohkris_admin_gate`) tidak valid — rute admin tanpa akses gerbang WAJIB mengembalikan **HTTP 404**, bukan redirect ke `/admin/login`.
- Melemahkan validasi keamanan: magic-bytes unggahan gambar, isolasi path `UPLOAD_DIR` vs `FORM_UPLOAD_DIR`, header `Cache-Control: private, no-store` pada `/admin/**`, `Permissions-Policy: camera=(self)` (wajib untuk scanner kamera), atau proteksi CSRF/SameSite.
- Memasukkan emoji atau simbol dekoratif ke berkas kode `.ts`, `.vue`, `.js`, atau `.css` (tanda baca tipografi sah pada salinan UI/SEO lama seperti em-dash, tanda kutip, hak cipta, dan `CSV_BOM` dipertahankan lewat entitas HTML pada template `.vue` atau escape `\uXXXX` pada `.ts` agar tampilan & keluaran tetap 100% identik sekaligus menjaga sumber kode bersih ASCII).

---

## 3. Pendekatan yang Dipertimbangkan & Keputusan

| Opsi | Ringkasan | Trade-off | Keputusan |
| :--- | :--- | :--- | :--- |
| **Opsi 1 — Nuxt 4 di branch `feat/nuxt-migration` (worktree terpisah)** | Memakai Nuxt 4 (`app/` + `server/` + `shared/`), Nitro preset `node-server` untuk VPS, dikembangkan di branch/worktree terpisah dari `main`. | Riwayat repo `Kevinnn911/Rohkris-Penus` tetap menyatu; pemisahan klien/server ketat; versi Next.js di `main` tetap bisa dijalankan paralel di port `3000` untuk pembanding visual 1:1. | **Dipilih pengguna** |
| **Opsi 2 — Nuxt 4 di folder/repo terpisah** | Proyek baru berdiri sendiri di luar repositori saat ini. | Memutus riwayat Git dan memerlukan manajemen dua repositori terpisah. | Ditolak |
| **Opsi 3 — Nuxt 3 (struktur root lama)** | Memakai Nuxt 3 tanpa folder `app/` dan `shared/`. | Struktur generasi lama di masa transisi ke Nuxt 4, padahal Node lokal `v20.20.2` mendukung penuh Nuxt 4. | Ditolak |

---

## 4. Arsitektur Target Nuxt 4 (Pemetaan 1:1)

### 4.1 Isolasi Git & Lingkungan
- Membuat branch `feat/nuxt-migration` dari commit `main` (`93e4d65`) di dalam git worktree terpisah (`../Rohkris-nuxt` atau `.worktrees/nuxt-migration`, tidak dicommit ke `main`).
- Versi Next.js di `c:\Best Project\Rohkris` tetap berjalan di port `3000` (MySQL lokal `127.0.0.1:3306`); versi Nuxt berjalan di port `3001` (terhubung ke MySQL yang sama) selama masa pembangunan & verifikasi visual.
- Aset statis `public/`, skema `database/`, `scripts/buat-admin.mjs`, serta `.env.local` tetap dipakai langsung tanpa duplikasi data.

### 4.2 Struktur Direktori Nuxt 4

```text
├── nuxt.config.ts                # Nuxt 4, Nitro node-server, Tailwind v4 (@tailwindcss/vite), @nuxt/fonts
├── app/                          # Khusus sisi aplikasi Vue (SSR + Client)
│   ├── app.vue                   # Root head/SEO, JSON-LD EducationalOrganization & WebSite, NuxtLayout
│   ├── error.vue                 # Pengganti app/error.tsx & app/not-found.tsx (status 404 & 500)
│   ├── assets/css/main.css       # Port 1:1 dari app/globals.css (@import "tailwindcss" + @theme)
│   ├── layouts/
│   │   ├── default.vue           # Pengganti app/(public)/layout.tsx (skip-link, Navbar, Footer — termasuk /tiket/[code])
│   │   ├── admin.vue             # Pengganti app/(admin-protected)/admin/layout.tsx (sidebar & akun)
│   │   └── blank.vue             # Layout polos khusus /admin/login
│   ├── middleware/
│   │   ├── admin-auth.ts         # Verifikasi sesi & super_admin via /api/auth/me (SSR + client)
│   │   └── admin-login-gate.ts   # Verifikasi gerbang ?key / cookie gerbang sebelum render /admin/login
│   ├── composables/
│   │   ├── useFormBuilder.ts     # Pembungkus reaktif Vue di atas shared/utils/forms/builder-reducer.ts
│   │   └── useTicketScanner.ts   # Wrapper kamera, BarcodeDetector, jsQR, Code-128B, WebAudio, USB gun
│   ├── components/               # Konversi 1:1 dari 41 berkas components/ (.tsx -> .vue)
│   │   ├── ui/                   # Badge, Button, Icons (seluruh SVG), States
│   │   ├── site/                 # Navbar, Brand, Footer, HeroBackdrop, PageHeader, EventCard, Kategori, KategoriFleksibel, Lightbox
│   │   ├── tiket/                # KartuETiket, AksiUnduhTiket
│   │   ├── formulir/             # FormulirPublik, InputPertanyaan
│   │   └── admin/                # Form*, Aksi*, Fields, Feedback, UnggahGambar, SubNavKegiatan,
│   │                             # formulir/, respons/, tiket/ (GaleriDesainTiket, ManajemenTiket, PindaiTiket)
│   └── pages/                    # Konversi 1:1 dari 37 halaman Next.js
│       ├── index.vue             # /
│       ├── kegiatan/             # index.vue, [slug]/index.vue, [slug]/daftar/index.vue, [slug]/daftar/ubah/[token].vue
│       ├── jadwal.vue            # /jadwal
│       ├── dokumentasi.vue       # /dokumentasi
│       ├── berita/               # index.vue, [slug].vue
│       ├── tentang.vue           # /tentang
│       ├── kontak.vue            # /kontak
│       ├── privasi.vue           # /privasi
│       ├── tiket/[code].vue      # /tiket/[code]
│       └── admin/
│           ├── login.vue         # /admin/login (layout: blank)
│           ├── index.vue         # /admin (dashboard)
│           ├── akses.vue         # /admin/akses (khusus super_admin)
│           ├── pengaturan.vue    # /admin/pengaturan
│           ├── desain-tiket.vue  # /admin/desain-tiket
│           ├── berita/           # index.vue, baru.vue, [id].vue
│           ├── galeri/           # index.vue, baru.vue, [id].vue
│           ├── pengumuman/       # index.vue, baru.vue, [id].vue
│           └── kegiatan/
│               ├── index.vue     # /admin/kegiatan
│               ├── baru.vue      # /admin/kegiatan/baru
│               └── [id].vue      # Parent nested layout memuat SubNavKegiatan
│                   └── [id]/     # index.vue, formulir.vue, respons.vue, tiket.vue, scan.vue
├── shared/                       # Kode TypeScript murni (dipakai aman oleh app/ & server/)
│   ├── types/                    # db.ts, forms.ts
│   └── utils/                    # cn, date, status, images, validation, forms/* (murni), tickets/* (murni)
├── server/                       # Khusus Node.js Nitro (TIDAK pernah ter-bundle ke browser)
│   ├── middleware/
│   │   └── 01.security-and-gate.ts
│   ├── utils/                    # env, db/*, data/*, auth/* (basis H3Event), email/*, markdown, uploads,
│   │                             # forms/{csv,email-template,files,rate-limit,storage,token},
│   │                             # tickets/{canvas2d,data,email-assets,png,qr,render-ticket-png,sync,ticket-code}
│   ├── routes/                   # Rute non-/api (HTTP binary, redirect, SEO)
│   │   ├── admin/gate/[key].get.ts
│   │   ├── admin/desain-tiket/preview.get.ts
│   │   ├── admin/kegiatan/[id]/respons/csv.get.ts
│   │   ├── admin/kegiatan/[id]/respons/berkas/[fileId].get.ts
│   │   ├── tiket/[code]/png.get.ts
│   │   ├── uploads/[...path].get.ts
│   │   ├── robots.txt.get.ts
│   │   └── sitemap.xml.get.ts
│   └── api/                      # Endpoint JSON & Multipart pengganti Server Components + 35 Server Actions
├── public/                       # Aset statis utuh (Logo.png, gedung-sekolah.jpg, icon/apple-icon/favicon, fonts/ticket, tickets/*)
├── database/                     # Skema & migrasi SQL utuh
├── scripts/                      # buat-admin.mjs + skrip/konfigurasi deploy VPS (ecosystem.config.cjs)
└── tests/unit/                   # Seluruh 11 berkas unit test Vitest (154+ kasus uji)
```

---

## 5. Pemetaan Keamanan, Autentikasi, & Environment

### 5.1 Environment Variables (Kompatibel Penuh dengan `.env.local` Lama)
`server/utils/env.ts` membaca seluruh variabel yang sudah digunakan aplikasi saat ini tanpa memaksa perubahan nama variabel di server produksi:
- **URL Situs:** `NUXT_PUBLIC_SITE_URL` -> fallback `NEXT_PUBLIC_SITE_URL` -> fallback `SITE_URL` -> fallback produksi `https://rohkrissmkpluspnb.biz.id` / lokal `http://localhost:3000` (atau origin request aktif).
- **Database:** `DATABASE_URL` atau `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME`.
- **Keamanan & Penyimpanan:** `ADMIN_SECRET_KEY` (dipakai untuk gerbang admin dan tanda tangan HMAC-SHA256 E-Tiket persis seperti implementasi `lib/tickets/ticket-code.ts` saat ini agar seluruh QR & tautan `/tiket/[code]?sig=...` lama tetap valid 100%), `UPLOAD_DIR`, dan `FORM_UPLOAD_DIR`.
- **Email:** `MAIL_TRANSPORT`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SENDMAIL_PATH`.

### 5.2 Gerbang Admin (`rohkris_admin_gate`) & Sesi (`rohkris_sesi`)
- **`server/middleware/01.security-and-gate.ts`:**
  1. Menetapkan header keamanan pada semua respons: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, serta menghapus `X-Powered-By`.
  2. Untuk seluruh path `/admin` dan `/admin/**` (serta `/api/admin/**`): menetapkan `Cache-Control: private, no-store, max-age=0`.
  3. Untuk `/admin` atau `/admin/**` (di luar `/admin/gate/**`) yang membawa query `?key=...`: mengarahkan (*redirect* 302) ke `/admin/gate/<encodedKey>` memakai `getPublicOrigin(event)` (menghormati `x-forwarded-host` & `x-forwarded-proto` dari reverse proxy VPS).
  4. **Perlindungan 404 Fail-Closed:** Di SSR halaman `/admin/**` (kecuali `/admin/gate/**`), bila tidak ada sesi aktif dan tidak ada cookie gerbang valid (`rohkris_admin_gate` cocok dengan `hashGateKey(ADMIN_SECRET_KEY)`), server mengembalikan **HTTP 404** (memakai `createError({ statusCode: 404 })`) sehingga halaman login tidak pernah terungkap ke publik.
- **`server/utils/auth/{gate,session,guard}.ts`:**
  - Mengadaptasi fungsi `cookies()` & `headers()` Next.js menjadi `getCookie(event, ...)`, `setCookie(event, ...)`, `deleteCookie(event, ...)`, dan `getRequestHeader(event, ...)`.
  - Mempertahankan nama cookie persis (`rohkris_admin_gate`, `rohkris_sesi`), opsi `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`, hashing SHA-256 token di tabel `admin_sessions`, serta pembatas percobaan login (`login_attempts`: 5 gagal/email atau 20 gagal/IP per 15 menit).
  - Setiap endpoint di `server/api/admin/**` WAJIB memanggil `requireAdminForApi(event)` (atau `requireSuperAdminForApi(event)` untuk `/api/admin/admins/**`) dan menolak permintaan lintas-origin tidak sah (pemeriksaan header `Origin`/`Host` untuk metode mutasi).

---

## 6. Pemetaan Lengkap API Pengganti Server Actions & Data Fetching

Seluruh 35 Server Actions (`lib/actions/*.ts`) dan pengambilan data SSR (`lib/data/*.ts`) dipetakan ke kontrak REST JSON / Multipart yang eksplisit dan tervalidasi Zod:

### 6.1 Endpoint Publik (`server/api/public/**`)
- `GET /api/public/bootstrap` — pengaturan situs (`site_settings`) untuk layout publik (`Footer`) & beranda.
- `GET /api/public/home` — data beranda (pengumuman aktif, kegiatan unggulan/terbit, warta terbaru, dokumentasi sorotan).
- `GET /api/public/events` & `GET /api/public/events/[slug]` — daftar & detail kegiatan terbit + status formulir.
- `GET /api/public/jadwal` — jadwal kegiatan mendatang & arsip.
- `GET /api/public/dokumentasi` — galeri dokumentasi terbit.
- `GET /api/public/berita` & `GET /api/public/berita/[slug]` — daftar & detail berita terbit.
- `GET /api/public/forms/[slug]` — definisi formulir aktif & sisa kuota untuk `/kegiatan/[slug]/daftar`.
- `POST /api/public/forms/[eventId]/submit` — pengganti `kirimFormulir` (menerima `multipart/form-data`, rate limit, transaksi pendaftaran + penerbitan tiket individu/kolektif + email CID).
- `GET /api/public/forms/edit/[token]` & `POST /api/public/forms/edit/[token]` — pengganti halaman ubah jawaban & `ubahJawaban`.
- `GET /api/public/tickets/[code]` — verifikasi `sig` HMAC + data kartu tiket publik untuk `/tiket/[code]`.

### 6.2 Endpoint Auth (`server/api/auth/**`)
- `GET /api/auth/me` — mengembalikan status `{ configured, hasGate, admin }` (dipakai middleware & layout admin, `Cache-Control: no-store`).
- `POST /api/auth/login` — pengganti `masuk` (verifikasi gerbang, throttle IP/email, scrypt password, buat sesi).
- `POST /api/auth/logout` — pengganti `keluar` (hapus sesi di DB & bersihkan cookie sesi).

### 6.3 Endpoint Admin (`server/api/admin/**` — seluruhnya dijaga `requireAdminForApi`)
- **Dashboard:** `GET /api/admin/dashboard`
- **Kegiatan (`events.ts`):** `GET /api/admin/events`, `GET /api/admin/events/[id]`, `POST /api/admin/events` (`buatEvent`), `PATCH /api/admin/events/[id]` (`perbaruiEvent`), `PATCH /api/admin/events/[id]/status` (`ubahStatusEvent`), `PATCH /api/admin/events/[id]/featured` (`ubahUnggulanEvent`), `PATCH /api/admin/events/[id]/ticket-design` (`terapkanDesainTiketEvent`), `DELETE /api/admin/events/[id]` (`hapusEvent`).
- **Formulir & Respons (`formulir-admin.ts`):** `GET /api/admin/events/[id]/form`, `PUT /api/admin/events/[id]/form` (`simpanFormulir`), `GET /api/admin/events/[id]/responses`, `DELETE /api/admin/events/[id]/responses/[responseId]` (`hapusRespons`), `DELETE /api/admin/events/[id]/responses` (`hapusSemuaRespons`).
- **Tiket & Pemindai (`scan-admin.ts`):** `GET /api/admin/events/[id]/tickets`, `POST /api/admin/tickets/qr` (`dapatkanDataUrlQr`), `POST /api/admin/tickets/preview-assets` (`dapatkanAsetPratinjauTiket`), `POST /api/admin/tickets/inspect` (`periksaKodeTiket`), `POST /api/admin/tickets/[ticketId]/checkin` (`konfirmasiKehadiran`), `POST /api/admin/tickets/[ticketId]/members/[memberId]/checkin` (`konfirmasiKehadiranAnggota`), `POST /api/admin/tickets/[ticketId]/benefits/[benefitKey]/claim` (`konfirmasiKupon`), `POST /api/admin/tickets/[ticketId]/claim-all` (`konfirmasiSemua`), `POST /api/admin/tickets/[ticketId]/resend-email` (`kirimUlangEmailTiket`).
- **Galeri & Upload (`media.ts`):** `GET /api/admin/media`, `GET /api/admin/media/[id]`, `POST /api/admin/media` (`buatMedia`), `PATCH /api/admin/media/[id]` (`perbaruiMedia`), `PATCH /api/admin/media/[id]/status` (`ubahStatusMedia`), `DELETE /api/admin/media/[id]` (`hapusMedia`), `POST /api/admin/media/upload` (`unggahBerkas` multipart <= 5 MB).
- **Berita (`news.ts`):** `GET /api/admin/news`, `GET /api/admin/news/[id]`, `POST /api/admin/news`, `PATCH /api/admin/news/[id]`, `PATCH /api/admin/news/[id]/status`, `DELETE /api/admin/news/[id]`.
- **Pengumuman (`announcements.ts`):** `GET /api/admin/announcements`, `GET /api/admin/announcements/[id]`, `POST /api/admin/announcements`, `PATCH /api/admin/announcements/[id]`, `DELETE /api/admin/announcements/[id]`.
- **Pengaturan & Akses Admin (`settings.ts`):** `GET /api/admin/settings`, `PUT /api/admin/settings` (`simpanPengaturan`), `GET /api/admin/admins` (`super_admin`), `POST /api/admin/admins` (`tambahAdmin`), `PATCH /api/admin/admins/[id]/status` (`ubahStatusAdmin`), `PATCH /api/admin/admins/[id]/role` (`ubahPeranAdmin`).

---

## 7. Strategi Deployment VPS & Operasional

- **Preset Nitro:** `nitro: { preset: "node-server" }` dengan `externals` / `inline` yang memastikan `mysql2`, `nodemailer`, `opentype.js`, `jpeg-js`, `jsqr`, `qrcode`, dan `@stacksjs/ts-webp` termuat mulus di `.output/server/index.mjs` tanpa masalah bundling.
- **Konfigurasi VPS:** Menyediakan `ecosystem.config.cjs` (PM2) yang membaca `.env.local` / `.env` pada port konfigurasi (`PORT=3000`, `HOST=127.0.0.1`) serta panduan contoh konfigurasi Nginx reverse proxy (`client_max_body_size 10m;`, `proxy_set_header X-Forwarded-Proto $scheme;`, `proxy_set_header X-Forwarded-Host $host;`) pada `README.md`.
- **Aset Font & Gambar Tiket:** `render-ticket-png.ts` membaca `public/fonts/ticket/*` dan `public/tickets/*` melalui resolver path yang mendukung baik mode pengembangan (`process.cwd()/public`) maupun hasil build produksi VPS (`.output/public` dan fallback `process.cwd()/public`).
- **Rendering Gambar Unggahan (`/uploads/**`) *(Keputusan Teknis)*:** Menggunakan elemen `<img>` standar (`loading="lazy"`, `decoding="async"`, `object-cover` sesuai ukuran kontainer Tailwind) tanpa memasang `@nuxt/image` / `sharp`. Keputusan ini menjaga portabilitas biner antara pengembangan Windows dan VPS Linux, menghindari ketergantungan biner native `libvips`/`sharp`, serta menutup sepenuhnya potensi permukaan serang *open image proxy* (seluruh unggahan lokal tetap disajikan cepat dari `/uploads/...` dengan header `Cache-Control: public, max-age=31536000, immutable`).
- **Catatan Aset Statis Favicon/Icon:** Memindahkan `app/icon.png`, `app/apple-icon.png`, dan `app/favicon.ico` dari konvensi file khusus Next.js ke `public/` agar tetap tersaji di `/icon.png`, `/apple-icon.png`, dan `/favicon.ico` (memanfaatkan berkas yang sudah ada di `public/`).

---

## 8. Verifikasi & Kriteria Selesai

Migrasi dinyatakan selesai dan siap di-*merge* ke `main` hanya apabila seluruh kriteria berikut terpenuhi:
1. **Pengujian Otomatis:** Seluruh 11 berkas unit test (`154+` pengujian) lulus via `npm test`, ditambah `npx nuxi typecheck` (`0` error), `npm run lint` (`0` error/warning), audit bebas emoji & simbol dekoratif (ASCII bersih pada berkas kode dengan entitas HTML / `\uXXXX` untuk tanda baca tipografi UI & `CSV_BOM`), dan `npm run build` (`exit code 0`).
2. **Uji Runtime Produksi VPS Lokal:** Menjalankan `node .output/server/index.mjs` melawan MySQL lokal dan memverifikasi:
   - Seluruh halaman publik (`/`, `/kegiatan`, `/jadwal`, `/dokumentasi`, `/berita`, `/tentang`, `/kontak`, `/privasi`, `/robots.txt`, `/sitemap.xml`) merender HTML SSR lengkap.
   - Akses `/admin` dan `/admin/login` tanpa gerbang mengembalikan `404`; akses via `/admin/gate/<ADMIN_SECRET_KEY>` membuka halaman login dan login admin berhasil.
   - Pratinjau & unduhan PNG `/admin/desain-tiket/preview?design=natal&mode=single` dan `group` serta `/tiket/[code]/png` menghasilkan gambar `1800 × 1037 px` valid yang lolos pindai QR & Barcode 1D.
   - Alur pendaftaran publik (individu & kolektif), ubah jawaban, form builder, unggah gambar, dan pemindai QR/Barcode berjalan tanpa error konsol.
3. **Verifikasi Visual 1:1:** Perbandingan langsung di browser antara Next.js (`localhost:3000`) dan Nuxt 4 (`localhost:3001`) pada tampilan desktop & mobile untuk halaman beranda, detail kegiatan, pendaftaran, panel admin, dan galeri desain tiket.

---

## 9. Diserahkan kepada Perencana & Implementor (*Left to the Builder*)

- Pembagian fase implementasi bertahap (*phased milestones*) dan urutan konversi komponen `.tsx -> .vue`.
- Pengaturan detail `eslint.config.mjs` (dengan `@nuxt/eslint`), `vitest.config.ts` (pemetaan alias `#shared`, `~/`), serta strategi *caching* Nitro (`routeRules`) untuk rute publik (`/`, `/berita`, `/jadwal`, `/kontak`, `/tentang`, `/privasi`, `/sitemap.xml`) yang setara dengan `revalidate` Next.js (5m / 10m / 1h).
- Penghapusan paket & berkas sisa Next.js/React di branch `feat/nuxt-migration` (`next.config.ts`, `proxy.ts`, `scripts/pack-standalone.mjs`, `scripts/pack-build.ps1`, dsb.) setelah seluruh fitur terverifikasi.
