# Rohkris Pelita Nusantara

Website resmi **Rohani Kristen SMK PLUS PELITA NUSANTARA** — portal informasi
publik untuk seluruh kegiatan, jadwal, berita, dan dokumentasi Rohkris,
dilengkapi panel admin, **Formulir Pendaftaran Internal**, serta **E-Tiket
Digital QR & Barcode 1D** agar pengurus dapat mengelola konten dan peserta
tanpa menyentuh source code.

Website dibangun dengan **Nuxt 4 (Vue 3 + Nitro + TypeScript + Tailwind CSS v4)**
dan **MySQL**, dirancang untuk berjalan mandiri di **VPS Linux** (Node.js
`>=20.19.0`, PM2 / systemd, dan Nginx reverse proxy).

> **Panduan lengkap deploy VPS dari nol (siap serah terima ke tim server/DevOps):**
> Lihat **[DEPLOY_VPS.md](./DEPLOY_VPS.md)** untuk langkah step-by-step instalasi
> Node.js 20, Swap, UFW, MySQL, `.env`, PM2, Nginx + SSL Certbot, Backup Cron,
> dan Troubleshooting.

---

### Daftar Isi

1. [Persyaratan](#1-persyaratan)
2. [Instalasi dan menjalankan lokal](#2-instalasi-dan-menjalankan-lokal)
3. [Menyiapkan database MySQL](#3-menyiapkan-database-mysql)
4. [Membuat admin pertama](#4-membuat-admin-pertama)
5. [Deploy ke VPS (Node.js + PM2 + Nginx)](#5-deploy-ke-vps-nodejs--pm2--nginx)
6. [Menjalankan test](#6-menjalankan-test)
7. [Backup](#7-backup)
8. [Environment variables](#8-environment-variables)
9. [Cara menambah kegiatan dari panel admin](#9-cara-menambah-kegiatan-dari-panel-admin)
   - [Formulir internal (pengganti Google Form)](#formulir-internal-pengganti-google-form)
   - [E-Tiket Digital & Pemindai Kode QR Multi-Fungsi](#e-tiket-digital-mode-perwakilankolektif--pemindai-universal-qr--barcode-1d)
10. [Struktur proyek](#10-struktur-proyek)
11. [Catatan keamanan](#11-catatan-keamanan)
12. [Yang masih dibutuhkan dari pihak sekolah](#12-yang-masih-dibutuhkan-dari-pihak-sekolah)

---

## 1. Persyaratan

| Kebutuhan | Versi |
|---|---|
| Node.js | **20 LTS+** (dikunci `>=20.19.0` di `package.json` dan `20` di `.nvmrc`) |
| npm | 10+ |
| Database | **MySQL 8.0.16+** atau **MariaDB 10.5+** |
| Process Manager (VPS) | **PM2** (`ecosystem.config.cjs`) atau **systemd** |
| Reverse Proxy (VPS) | **Nginx** (dengan SSL Certbot / Let's Encrypt) |

Semua data, akun admin, foto unggahan, dan berkas peserta tersimpan di server
Anda sendiri tanpa ketergantungan pada layanan SaaS pihak ketiga.

---

## 2. Instalasi dan menjalankan lokal

```bash
npm install
cp .env.example .env.local     # lalu isi koneksi database & ADMIN_SECRET_KEY
npm run dev
```

Server pengembangan berjalan di `http://localhost:3000`. Panel admin dapat dibuka
melalui gerbang rahasia:
`http://localhost:3000/admin/gate/<ADMIN_SECRET_KEY>` (atau
`http://localhost:3000/admin/login?key=<ADMIN_SECRET_KEY>`).

Untuk MySQL lokal di Windows bisa memakai **Laragon** atau **XAMPP**.

Perintah yang tersedia:

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | Menjalankan server pengembangan Nuxt 4 (port `3000`) |
| `npm run build` | Build produksi Nitro `node-server` (menghasilkan `.output/server/index.mjs`) |
| `npm start` | Menjalankan hasil build produksi (`node --env-file-if-exists=.env --env-file-if-exists=.env.local .output/server/index.mjs`) |
| `npm run preview` | Alias menjalankan hasil build produksi dengan pemuatan otomatis `.env` & `.env.local` |
| `npm run admin:buat` | Membuat super admin / mengatur ulang kata sandi admin |
| `npm run lint` | Memeriksa gaya kode (`eslint .`) |
| `npm run typecheck` | Memeriksa tipe TypeScript & Nuxt (`nuxt typecheck`) |
| `npm test` | Menjalankan seluruh unit test Vitest (`vitest run`) |

---

## 3. Menyiapkan database MySQL

### Di VPS Linux (MySQL / MariaDB)

1. Masuk ke MySQL sebagai root:
   ```bash
   sudo mysql
   ```
2. Buat database dan user aplikasi khusus (cukup hak baca/tulis pada database
   Rohkris, tidak perlu `ALL PRIVILEGES` global):
   ```sql
   CREATE DATABASE rohkris CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'rohkris_app'@'127.0.0.1' IDENTIFIED BY 'KATA_SANDI_KUAT';
   GRANT SELECT, INSERT, UPDATE, DELETE ON rohkris.* TO 'rohkris_app'@'127.0.0.1';
   FLUSH PRIVILEGES;
   ```
3. Impor skema lengkap (`database/schema.sql` sudah mencakup seluruh tabel
   termasuk Formulir Internal dan E-Tiket QR):
   ```bash
   mysql -u root -p rohkris < database/schema.sql
   ```
4. (Opsional) Impor juga `database/seed-demo.sql` untuk data contoh berlabel
   `[DEMO]`. Hapus sebelum situs dibuka untuk umum:
   ```sql
   DELETE FROM events        WHERE title LIKE '[DEMO]%';
   DELETE FROM news_posts    WHERE title LIKE '[DEMO]%';
   DELETE FROM announcements WHERE title LIKE '[DEMO]%';
   DELETE FROM media_items   WHERE title LIKE '[DEMO]%';
   ```

> Impor `schema.sql` dan file di `database/migrations/` memakai user admin
> MySQL (`root`), bukan user aplikasi, karena pembuatan tabel/trigger
> membutuhkan hak `CREATE` dan `TRIGGER`.

### Di komputer lokal

```bash
mysql -u root -p -e "CREATE DATABASE rohkris CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
mysql -u root -p rohkris < database/schema.sql
mysql -u root -p rohkris < database/seed-demo.sql   # opsional
```

Lalu isi `.env.local`:

```bash
DATABASE_HOST=127.0.0.1
DATABASE_PORT=3306
DATABASE_NAME=rohkris
DATABASE_USER=root
DATABASE_PASSWORD=
```

---

## 4. Membuat admin pertama

Aplikasi sengaja **tidak memiliki akun bawaan**. Admin pertama dibuat lewat
terminal dari folder aplikasi (env database harus sudah terisi di `.env` atau
`.env.local`):

```bash
npm run admin:buat
```

Skrip menanyakan email, nama, dan kata sandi (minimal 10 karakter; ketikan
kata sandi tidak tampil di layar). Akun yang dibuat berperan **super admin**.

- Bila email sudah ada, skrip **mengatur ulang** kata sandinya, mengaktifkan
  akun, dan mengeluarkan semua sesi lamanya. Pakai ini bila lupa kata sandi.
- Admin berikutnya cukup ditambahkan dari panel → **Kelola Admin** (email,
  nama, kata sandi awal, peran).

---

## 5. Deploy ke VPS (Node.js + PM2 + Nginx)

Arsitektur produksi menggunakan preset Nitro **`node-server`** yang
menghasilkan bundel mandiri `.output/server/index.mjs`, berjalan pada
`127.0.0.1:3000` di bawah PM2 (`ecosystem.config.cjs`) dan dilayani oleh
Nginx reverse proxy dengan HTTPS.

### Langkah pertama kali di VPS

1. **Siapkan direktori aplikasi & penyimpanan persisten di luar folder build:**
   ```bash
   sudo mkdir -p /var/www/rohkris /var/lib/rohkris/uploads /var/lib/rohkris/form-uploads
   sudo chown -R $USER:$USER /var/www/rohkris /var/lib/rohkris
   chmod 750 /var/lib/rohkris/uploads /var/lib/rohkris/form-uploads
   ```
2. **Clone repository dan install dependensi:**
   ```bash
   cd /var/www/rohkris
   git clone https://github.com/Kevinnn911/Rohkris-Penus.git .
   npm ci
   ```
3. **Konfigurasi environment produksi (`.env`):**
   ```bash
   cp .env.example .env
   chmod 600 .env
   ```
   Isi nilai produksi pada `.env`:
   - `NITRO_HOST=127.0.0.1` dan `NITRO_PORT=3000`
   - `DATABASE_HOST=127.0.0.1`, `DATABASE_PORT=3306`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`
   - `NUXT_PUBLIC_SITE_URL=https://rohkrissmkpluspnb.biz.id`
   - `ADMIN_SECRET_KEY=<hasil uuidgen>`
   - `UPLOAD_DIR=/var/lib/rohkris/uploads`
   - `FORM_UPLOAD_DIR=/var/lib/rohkris/form-uploads`
   - `MAIL_FROM`, `MAIL_TRANSPORT`, dan `SMTP_*` (bila email konfirmasi dipakai)
4. **Build produksi Nuxt 4:**
   ```bash
   npm run build
   ```
   Hasil kompilasi siap dijalankan pada `.output/server/index.mjs`.
5. **Siapkan database & buat akun super admin pertama:**
   ```bash
   mysql -u root -p rohkris < database/schema.sql
   npm run admin:buat
   ```
6. **Jalankan aplikasi dengan PM2:**
   ```bash
   pm2 start ecosystem.config.cjs --env production
   pm2 save
   pm2 startup
   ```
   > **Catatan pemuatan `.env` di produksi:** `node .output/server/index.mjs`
   > tanpa flag tidak otomatis membaca berkas `.env` maupun `.env.local`.
   > `ecosystem.config.cjs`, `npm start`, dan `npm run preview` sudah menyertakan
   > `--env-file-if-exists=.env --env-file-if-exists=.env.local` untuk Node.js `>=20.19`
   > (dan `ecosystem.config.cjs` menyetel `NODE_ENV=production` pada `env` bawaan maupun
   > `env_production`). Bila menjalankan manual tanpa PM2 atau skrip npm, gunakan:
   > ```bash
   > node --env-file-if-exists=.env --env-file-if-exists=.env.local .output/server/index.mjs
   > ```
7. **Konfigurasi Nginx Reverse Proxy:**
   Buat berkas `/etc/nginx/sites-available/rohkris`:
   ```nginx
   # Batas laju tingkat Nginx (taruh di blok http {} /etc/nginx/nginx.conf):
   # limit_req_zone $binary_remote_addr zone=rohkris_gate:10m rate=10r/m;
   # limit_req_zone $binary_remote_addr zone=rohkris_png:10m rate=60r/m;

   # Tolak permintaan ber-Host tidak dikenal (anti Host-header poisoning)
   server {
       listen 80 default_server;
       listen [::]:80 default_server;
       server_name _;
       return 444;
   }

   server {
       listen 80;
       server_name rohkrissmkpluspnb.biz.id www.rohkrissmkpluspnb.biz.id;

       client_max_body_size 10m;
       server_tokens off;

       # Aktifkan HSTS pada blok listen 443 ssl setelah Certbot terpasang:
       # add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

       location /admin/gate/ {
           # limit_req zone=rohkris_gate burst=5 nodelay;
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection "upgrade";
       }
   }
   ```
   Aktifkan situs dan pasang sertifikat SSL Let's Encrypt:
   ```bash
   sudo ln -s /etc/nginx/sites-available/rohkris /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d rohkrissmkpluspnb.biz.id -d www.rohkrissmkpluspnb.biz.id
   ```
   > Pastikan `client_max_body_size 10m;` terpasang di Nginx agar unggahan foto
   > admin (maks. 5 MB) dan berkas formulir peserta (maks. 10 MB per kiriman)
   > tidak ditolak dengan `413 Request Entity Too Large`, serta header
   > `X-Forwarded-Proto` dan `X-Forwarded-Host` diteruskan agar redirect HTTPS
   > dan gerbang admin bekerja akurat.
8. **Akses Panel Admin:**
   Buka URL gerbang admin khusus:
   `https://rohkrissmkpluspnb.biz.id/admin/gate/<ADMIN_SECRET_KEY>`
   (atau `https://rohkrissmkpluspnb.biz.id/admin/login?key=<ADMIN_SECRET_KEY>`).
   Akses langsung ke `/admin` atau `/admin/login` tanpa cookie gerbang
   otomatis disajikan halaman **404 Not Found**.

### Memperbarui aplikasi di VPS

1. **Bila pembaruan membawa berkas baru di `database/migrations/`**, jalankan
   berkas SQL migrasi tersebut terlebih dahulu pada database `rohkris`:
   - `database/migrations/2026-10-formulir-internal.sql` (untuk fitur Formulir Internal)
   - `database/migrations/2026-11-e-tiket-qr.sql` (untuk fitur E-Tiket Digital & Pemindai QR)
   - `database/migrations/2026-11-whatsapp-formulir.sql` (untuk fitur Undangan Grup / Saluran WhatsApp fleksibel — juga memiliki auto-migrasi saat admin menyimpan pengaturan formulir)
   - `database/migrations/2026-11-kolektif-perwakilan.sql` (untuk fitur Mode Pendaftaran Perwakilan / Kolektif, daftar anggota `ticket_participants`, dan kupon multi-peserta — aplikasi juga menjalankan auto-migrasi idempoten saat fitur diakses)
   - `database/migrations/2026-11-desain-tiket.sql` (untuk pemilihan template desain E-Tiket seperti edisi Natal & Klasik)
   - `database/migrations/2026-11-tiket-email-identik.sql` (untuk aset CID email & penyelarasan E-Tiket)
2. **Tarik kode terbaru, install, build ulang, dan reload PM2:**
   ```bash
   cd /var/www/rohkris
   git pull origin main
   npm ci
   npm run build
   pm2 reload ecosystem.config.cjs --env production
   ```

---

## 6. Menjalankan test

### Unit test & Quality Gate (tidak perlu database)

```bash
npm test
npm run typecheck
npm run lint
```

Mencakup logika yang paling rawan salah:

- **Status pendaftaran**: matriks lengkap kapan tombol *Daftar Sekarang* boleh
  muncul (status kegiatan × status pendaftaran × ada/tidaknya URL × jadwal).
- **Sanitasi Markdown**: `<script>`, `onerror`, `javascript:`, dan `<iframe>`
  harus terbuang, sementara format sah tetap utuh.
- **Validasi form**: slug, URL https, path unggahan, urutan waktu, batas unggahan.
- **Kata sandi & unggahan**: hash scrypt, deteksi isi gambar (berkas PHP
  berkedok `.png` ditolak), dan penolakan path traversal.
- **Tanggal WIB**: konversi UTC ↔ Asia/Jakarta, termasuk pergantian hari.
- **Formulir internal & E-Tiket QR**: validasi definisi form, percabangan bagian,
  tanda tangan kriptografi HMAC SHA-256 kode QR, rendering PNG 1800×1037, dan
  resolusi data peserta.
- **Kontrak API & Keamanan Nuxt**: verifikasi rute gerbang admin 404 fail-closed,
  proteksi CSRF/Same-Origin, kontrak payload publik & admin, serta SSR shell.

### Uji manual sebelum rilis

- [ ] Pengunjung anonim melihat event published, **tidak** melihat draft.
- [ ] Detail event tanpa `registration_url` tidak menampilkan tombol daftar rusak.
- [ ] Tombol daftar membuka URL tersimpan di tab baru atau menuju `/kegiatan/[slug]/daftar`.
- [ ] `/admin` tanpa kunci gerbang menampilkan 404 Not Found.
- [ ] Akun yang dinonaktifkan langsung kehilangan akses.
- [ ] Unggah poster berhasil dan gambarnya tampil di halaman publik (`/uploads/...`).
- [ ] Event draft → publish langsung tampil di publik tanpa rebuild.
- [ ] Tampilan rapi pada lebar ponsel, tablet, dan desktop.

---

## 7. Backup

Semua data ada di VPS Anda, jadi **backup rutin wajib dijadwalkan**:

- **Database**: jadwalkan `mysqldump --single-transaction rohkris > backup.sql`
  secara berkala (misalnya harian via cron).
- **Foto unggahan**: arsipkan folder `UPLOAD_DIR` (`/var/lib/rohkris/uploads`).
- **Berkas peserta formulir internal**: folder `FORM_UPLOAD_DIR`
  (`/var/lib/rohkris/form-uploads`). Berisi data pribadi siswa — simpan
  cadangannya dengan aman dan hapus bila kegiatan sudah selesai.

---

## 8. Environment variables

| Variabel | Sifat | Wajib | Keterangan |
|---|---|---|---|
| `NITRO_HOST` | Server | Disarankan | Host bind Nitro (`127.0.0.1` di balik Nginx) |
| `NITRO_PORT` | Server | Disarankan | Port server Nitro (bawaan `3000`) |
| `DATABASE_HOST` | **RAHASIA** | Ya | Biasanya `127.0.0.1` |
| `DATABASE_PORT` | Rahasia | Tidak | Default `3306` |
| `DATABASE_NAME` | **RAHASIA** | Ya | Nama database MySQL, mis. `rohkris` |
| `DATABASE_USER` | **RAHASIA** | Ya | User MySQL dengan hak SELECT/INSERT/UPDATE/DELETE |
| `DATABASE_PASSWORD` | **RAHASIA** | Ya | Kata sandi user MySQL |
| `DATABASE_URL` | **RAHASIA** | Tidak | Alternatif satu baris `mysql://user:pass@host:3306/db` |
| `UPLOAD_DIR` | Server | Disarankan | Folder foto unggahan, di luar folder aplikasi (`/var/lib/rohkris/uploads`) |
| `NUXT_PUBLIC_SITE_URL` | Publik | Disarankan | Domain produksi untuk SEO, Open Graph & sitemap (kompatibel mundur dengan `NEXT_PUBLIC_SITE_URL` dan `SITE_URL`) |
| `NODE_ENV` | Server | Ya (produksi) | `production`, mengaktifkan cookie `Secure` |
| `DB_POOL_LIMIT` | Server | Tidak | Jumlah koneksi pool MySQL (bawaan `20`, rentang `5`-`50`) |
| `ADMIN_SECRET_KEY` | **RAHASIA** | Ya | Kunci gerbang panel admin (`/admin/gate/<key>`) |
| `TICKET_SIGNING_SECRET` | **RAHASIA** | Disarankan | Kunci HMAC khusus QR & tautan E-Tiket (terpisah dari kunci gerbang admin; fallback terderivasi bila kosong) |
| `TICKET_SIGNING_SECRET_PREVIOUS` | **RAHASIA** | Tidak | Kunci lama saat rotasi `TICKET_SIGNING_SECRET` agar tiket yang sudah terbit tetap sah |
| `FORM_TOKEN_SECRET` | **RAHASIA** | Disarankan | Kunci khusus token anti-spam formulir (terpisah dari kunci gerbang admin) |
| `FORM_RATE_LIMIT_SUBMIT_PER_IP` | Server | Tidak | Batas kiriman formulir per IP per 10 menit (bawaan `350` untuk NAT Wi-Fi sekolah) |
| `FORM_UPLOAD_DIR` | Server | Disarankan | Folder **privat** berkas unggahan peserta formulir internal. Harus di luar folder aplikasi dan **tidak boleh** berada di dalam `UPLOAD_DIR` (aplikasi menolak bekerja bila bertumpuk) |
| `MAIL_FROM` | Server | Untuk email | Pengirim email konfirmasi, mis. `Rohkris <noreply@domainanda.sch.id>` |
| `MAIL_TRANSPORT` | Server | Tidak | `smtp` (bawaan) atau `sendmail` (pakai `/usr/sbin/sendmail` Linux) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | Server | Untuk SMTP | Mis. `mail.domainanda.sch.id`, `465`, `true` |
| `SMTP_USER` / `SMTP_PASS` | **RAHASIA** | Untuk SMTP | Akun SMTP pengirim |

**Variabel berawalan `NUXT_PUBLIC_` ikut terkirim ke browser.** Jangan pernah
menaruh rahasia di sana, dan jangan commit `.env` atau `.env.local`.

---

## 9. Cara menambah kegiatan dari panel admin

1. Masuk ke `/admin`, pilih **Kegiatan → + Buat Kegiatan**.
2. Isi judul; slug URL terisi otomatis dan masih bisa diubah.
3. Pilih kategori, lalu isi ringkasan dan deskripsi (mendukung Markdown).
4. Unggah poster, atau tempel URL gambar yang diawali `https://`.
5. Isi waktu mulai/selesai dalam **WIB**, lokasi, dan format kegiatan.
6. Bagian **Pendaftaran** — perhatikan dua kolom yang berbeda:
   - **Tautan PENDAFTARAN** → tujuan tombol *Daftar Sekarang* (Google Forms).
   - **Tautan DOKUMEN PENDUKUNG** → rundown, booklet, atau surat izin.
7. Atur status pendaftaran. Tombol daftar hanya muncul bila status **Dibuka**
   **dan** formulirnya siap: tautan `https://` untuk formulir luar, atau formulir
   internal yang sudah berisi pertanyaan.
8. Simpan sebagai **Draft** dulu bila belum siap, lalu **Terbitkan** dari daftar
   kegiatan. Perubahan langsung tampil di website tanpa deploy ulang.

---

### Formulir internal (pengganti Google Form)

Selain tautan Google Form, setiap kegiatan bisa memakai formulir yang dibuat
langsung di panel admin. Jawaban tersimpan di server dan hanya bisa dilihat admin.

1. **Satu kali**: jalankan `database/migrations/2026-10-formulir-internal.sql`
   (bila memperbarui dari database lama), lalu isi `FORM_UPLOAD_DIR` bila formulir
   memakai pertanyaan unggah berkas.
2. Buka kegiatan → tab **Detail** → bagian Pendaftaran → pilih **Formulir internal**,
   atur status **Dibuka** dan (opsional) waktu buka/tutup, lalu simpan.
3. Tab **Formulir**: susun bagian & pertanyaan (jawaban singkat, paragraf, pilihan
   ganda, kotak centang, dropdown, skala linear, kisi pilihan, tanggal, waktu,
   unggah berkas). Pilihan ganda/dropdown bisa **melompat ke bagian** tertentu
   (hanya ke bagian sesudahnya). Gunakan tab **Pratinjau** untuk mencoba.
4. Tab **Pengaturan** (di builder): kumpulkan email, satu respons per email,
   izinkan ubah jawaban, kirim salinan email, **kuota**, pesan setelah kirim,
   dan teks persetujuan data.
5. Tab **Respons**: ringkasan per pertanyaan, tampilan per respons (termasuk
   unduh berkas), **ekspor CSV** — pilih *CSV (Excel)* untuk Excel berbahasa
   Indonesia (pemisah titik koma) atau *CSV (Google Sheets)* — dan hapus respons.

Catatan:
- Setelah ada respons, jenis pertanyaan yang sudah ada dikunci; teks dan opsi
  masih boleh diubah. Respons lama tetap terbaca walau opsi/pertanyaan dihapus.
- Kuota dijaga di database dengan penguncian baris, sehingga dua kiriman
  bersamaan tidak bisa melampaui kuota.
- **Email konfirmasi** butuh `MAIL_FROM` + SMTP (atau `MAIL_TRANSPORT=sendmail`).
  Bila belum dikonfigurasi, opsi kirim salinan otomatis nonaktif.
- Formulir tanpa login dilindungi kolom jebakan bot, token waktu, dan batas
  kiriman per jaringan. “Satu respons per email” mencegah pendaftaran ganda
  tanpa sengaja, bukan verifikasi identitas.

---

### E-Tiket Digital, Mode Perwakilan/Kolektif, & Pemindai Universal QR + Barcode 1D

Kegiatan yang memakai **Formulir internal** dapat menerbitkan E-Tiket resmi
bergaya fisik *tear-off stub* dengan **QR Code** ber-signature HMAC SHA-256 dan
**Barcode 1D standar ISO/IEC 15417 Code-128B** untuk presensi kehadiran (*check-in*)
serta penukaran kupon fasilitas (misalnya konsumsi, suvenir, photobooth).

1. **Satu kali**: jalankan `database/migrations/2026-11-e-tiket-qr.sql` dan
   `database/migrations/2026-11-kolektif-perwakilan.sql` pada database lama
   (atau gunakan `database/schema.sql` untuk instalasi baru; sistem juga memiliki
   auto-migrasi idempoten otomatis).
2. Buka kegiatan → tab **Formulir** → sub-tab **Pengaturan**:
   - Aktifkan **Terbitkan E-Tiket & Kode QR**, pilih mode penukaran (**Fleksibel Bertahap**
     atau **Semua Sekaligus / Otomatis**), serta daftar kupon/fasilitas.
   - (Opsional, bisa **ON/OFF** per kegiatan) Aktifkan **Mode Pendaftaran Perwakilan / Kolektif**
     bila 1 perwakilan pendaftar (PJ) bertugas mendaftarkan teman-temannya dalam satu
     kiriman. Pilih mode tiket **1 Tiket Rombongan Terpadu** (mencantumkan nama/WA perwakilan,
     daftar seluruh peserta bernomor, dan kupon `Nx`) atau **Tiket Terpisah per Peserta**.
     Penyimpanan pengaturan juga otomatis menyinkronkan data pendaftaran lama bila dipetakan.
3. Saat peserta / perwakilan mendaftar:
   - Layar selesai langsung menampilkan kartu **E-Tiket Digital**, tautan permanen
     `/tiket/[code]?sig=...`, serta tombol **Download Tiket (PNG)** dan **Cetak / Simpan PDF**.
   - Bila email konfirmasi aktif, E-Tiket dengan tata letak *tear-off stub* seragam
     (lengkap dengan QR CID, Barcode 1D CID, strip ilustrasi, daftar peserta, dan tombol
     **Buka & Unduh E-Tiket PNG Resolusi Penuh**) otomatis dikirimkan ke surel pendaftar.
4. **Tab Tiket** (`/admin/kegiatan/[id]/tiket`): memantau daftar tiket & metrik per kepala
   peserta, klik langsung **Hubungi WA Perwakilan**, ceklis hadir per anggota rombongan,
   kirim ulang surel tiket, serta membuka modal **Tiket Cadangan Server**.
5. **Tab Pindai QR** (`/admin/kegiatan/[id]/scan`): pemindai universal lintas perangkat
   (Laptop Windows/Mac, Android, iPhone iOS Safari) yang membaca **QR Code** maupun
   **Barcode 1D Code-128B** via kamera langsung, unggah gambar/screenshot tiket, maupun
   *USB Barcode Scanner Gun* dengan proteksi *anti-double-claim* dan isolasi lintas kegiatan.

---

## 10. Struktur proyek

```
app/
  assets/css/main.css        Token tema Pelita & utilitas Tailwind CSS v4
  components/
    site/                    Navbar, Footer, EventCard, KategoriFleksibel, Lightbox
    formulir/                FormulirPublik, InputPertanyaan, LayarSelesai
    tiket/                   KartuETiket, AksiUnduhTiket (ekspor PNG & cetak PDF)
    admin/                   Form CRUD, PembangunFormulir, Respons, ManajemenTiket, PindaiTiket
    ui/                      Button, Badge, Icon, state kosong/galat/muat
  composables/               useFormBuilder, useTicketScanner
  layouts/                   default.vue, blank.vue, admin.vue
  middleware/                admin-auth.ts, admin-login-gate.ts
  pages/
    index.vue, kegiatan/, jadwal.vue, dokumentasi.vue, berita/, tentang.vue, kontak.vue, privasi.vue
    tiket/[code].vue         Halaman E-Tiket digital publik
    admin/                   Panel admin & manajemen kegiatan/formulir/tiket/scan
server/
  api/                       Endpoint REST JSON publik, auth, dan admin
  middleware/                01.security-and-gate.ts (gerbang admin 404 & ?key= redirect)
  plugins/                   security-headers.ts (CSP, X-Frame-Options, nosniff, dll.)
  routes/                    robots.txt, sitemap.xml, /uploads/[...path], /tiket/[code]/png, /admin/gate/[key]
  utils/
    auth/                    guard.ts, session.ts, password.ts, gate.ts, gate-crypto.ts, csrf.ts
    db/                      index.ts (koneksi MySQL mysql2), ensure-collective-schema.ts
    data/                    Query publik, admin, dan formulir
    forms/                   Validasi kiriman, CSV, penyimpanan berkas, email, rate-limit
    tickets/                 Kode tiket, HMAC QR, generator QR, renderer PNG 1800x1037, klaim check-in
    email/                   Pengirim surel Nodemailer (SMTP / sendmail + lampiran CID QR)
shared/
  types/                     Tipe DB, UI, Admin, Formulir, Tiket bersama client & server
  utils/                     Validasi Zod, tanggal WIB, status pendaftaran, form builder & ticket helpers
database/
  schema.sql                 Skema lengkap MySQL (siap import untuk instalasi baru)
  seed-demo.sql              Data DEMO berlabel
  migrations/                Skrip SQL migrasi bertahap untuk database yang sudah berjalan
scripts/
  buat-admin.mjs             CLI pembuat/pengatur ulang super admin
tests/
  unit/                      Vitest — pengujian logika inti, keamanan, kontrak API, & renderer tiket
ecosystem.config.cjs         Konfigurasi PM2 produksi untuk `.output/server/index.mjs`
nuxt.config.ts               Konfigurasi Nuxt 4, Nitro `node-server`, routeRules, & Tailwind v4
```

---

## 11. Catatan keamanan

Keamanan panel bertumpu pada **tiga lapis**, bukan pada URL yang sulit ditebak:

1. **Gerbang kunci rahasia UUID (`ADMIN_SECRET_KEY`).** Nitro server middleware
   (`server/middleware/01.security-and-gate.ts`) dan route middleware
   (`app/middleware/admin-login-gate.ts`) memastikan pengunjung atau bot yang
   mengakses `/admin` atau `/admin/login` tanpa kunci gerbang langsung menerima
   respons **404 Not Found** (`Cache-Control: private, no-store, max-age=0`).
2. **Gerbang sesi server (`requireAdminSession()` / `requireAdminForApi()`).**
   Memverifikasi token sesi dari cookie `HttpOnly` terhadap tabel
   `admin_sessions` dan mencocokkannya dengan baris aktif di `admin_users`.
3. **Pemeriksaan ulang + proteksi CSRF di setiap endpoint API mutasi.**
   Seluruh `server/api/admin/**` memanggil `assertSameOrigin(event)` dan
   `requireAdminForApi(event)` secara eksplisit.

Hal lain yang diterapkan:

- Halaman login memakai layout terpisah (`blank`) dan middleware
  `admin-login-gate` agar pengguna yang belum masuk tidak terjebak loop
  pengalihan.
- Markdown dari admin disanitasi memakai *allowlist* pada AST
  (`rehype-sanitize`) sebelum dirender; HTML mentah tidak pernah dipercaya.
- Kode QR E-Tiket ditandatangani secara kriptografis dengan HMAC SHA-256
  (`timingSafeEqual`) dan divalidasi per ID kegiatan agar tidak bisa dipalsukan
  atau dipakai lintas kegiatan.
- URL pendaftaran dan dokumen wajib `https://`, divalidasi di form, API server,
  dan oleh `CHECK` constraint database.
- Tautan eksternal memakai `target="_blank"` dengan `rel="noopener noreferrer"`.
- Unggahan dibatasi jenis MIME dan ukuran (5 MB), diverifikasi magic bytes-nya,
  dan nama berkas dinormalkan agar bebas path traversal.
- Trigger database mencegah super admin terakhir dinonaktifkan atau dihapus.
- Panel admin diberi `noindex` dan dikecualikan dari `robots.txt` serta sitemap.
- Header keamanan dasar dan CSP dikelola oleh `server/plugins/security-headers.ts`
  serta aturan `routeRules` di `nuxt.config.ts`.

---

## 12. Yang masih dibutuhkan dari pihak sekolah

Hal-hal berikut dapat disesuaikan langsung melalui panel admin sebelum atau
sesudah rilis:

| Item | Cara mengganti |
|---|---|
| **Visi, misi, nilai, profil Rohkris** | Panel admin → **Pengaturan → Halaman Tentang** |
| **Email dan nomor kontak** | Panel admin → **Pengaturan → Kontak** |
| **Tautan media sosial** | Panel admin → **Pengaturan → Media Sosial** |
| **Foto dokumentasi kegiatan** | Panel admin → **Dokumentasi**. Pastikan izin penggunaan foto siswa sudah sesuai kebijakan sekolah. |
| **Keterangan/alamat sekolah** | Panel admin → **Pengaturan → Identitas Situs** |
| **Domain produksi** | Isi `NUXT_PUBLIC_SITE_URL` saat deployment |
| **Data kegiatan sebenarnya** | Hapus data `[DEMO]`, lalu isi lewat panel admin |

Selain itu, perlu keputusan dari pihak sekolah mengenai:

- Siapa yang menjadi **super admin** pertama.
- Kebijakan persetujuan penggunaan foto siswa di halaman dokumentasi.
- Apakah halaman **Kebijakan Privasi** perlu ditinjau pihak sekolah sebelum rilis.
