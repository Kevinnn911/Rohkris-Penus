# Panduan Lengkap Setup & Deploy VPS — Rohkris Pelita Nusantara

Dokumen ini adalah **panduan siap pakai (hand-off guide)** untuk menginstal, mengonfigurasi, menjalankan, dan memelihara website **Rohkris Pelita Nusantara** (Nuxt 4 + Nitro `node-server` + MySQL 8 + PM2 + Nginx + SSL Let's Encrypt) pada VPS Linux (Ubuntu 22.04 / 24.04 LTS atau Debian 12).

> **Target Arsitektur Produksi:**
> - **Runtime:** Node.js 20 LTS (`>= 20.19.0`, wajib karena fitur `--env-file-if-exists`)
> - **Server Aplikasi:** Nuxt 4 / Nitro `node-server` (`.output/server/index.mjs`) di `127.0.0.1:3000`
> - **Process Manager:** PM2 (`ecosystem.config.cjs`, **wajib `instances: 1` / fork mode**)
> - **Database:** MySQL 8.0.16+ atau MariaDB 10.5+ (lokal di `127.0.0.1:3306`)
> - **Reverse Proxy & SSL:** Nginx + Certbot (Let's Encrypt)
> - **Storage Persisten:** `/var/lib/rohkris/uploads` (publik) & `/var/lib/rohkris/form-uploads` (privat, **terpisah**)

---

## Daftar Isi

1. [Spesifikasi Minimal VPS & Persiapan Awal](#1-spesifikasi-minimal-vps--persiapan-awal)
2. [Instalasi Node.js 20 LTS, PM2, MySQL, Nginx, & Certbot](#2-instalasi-nodejs-20-lts-pm2-mysql-nginx--certbot)
3. [Konfigurasi Firewall (UFW)](#3-konfigurasi-firewall-ufw)
4. [Setup Database MySQL & User Aplikasi](#4-setup-database-mysql--user-aplikasi)
5. [Clone Repository & Direktori Penyimpanan Persisten](#5-clone-repository--direktori-penyimpanan-persisten)
6. [Konfigurasi Environment Produksi (`.env`)](#6-konfigurasi-environment-produksi-env)
7. [Install Dependensi, Build Produksi, Impor Skema, & Buat Super Admin](#7-install-dependensi-build-produksi-impor-skema--buat-super-admin)
8. [Menjalankan Aplikasi dengan PM2](#8-menjalankan-aplikasi-dengan-pm2)
9. [Konfigurasi Nginx Reverse Proxy & SSL HTTPS](#9-konfigurasi-nginx-reverse-proxy--ssl-https)
10. [Verifikasi Wajib Pasca-Deploy (Checklist)](#10-verifikasi-wajib-pasca-deploy-checklist)
11. [Jadwal Backup Otomatis (Cron Harian)](#11-jadwal-backup-otomatis-cron-harian)
12. [Prosedur Update Aplikasi & Troubleshooting](#12-prosedur-update-aplikasi--troubleshooting)

---

## 1. Spesifikasi Minimal VPS & Persiapan Awal

| Komponen | Minimal | Disarankan (Acara Besar / 300+ Pendaftar Serentak) |
|---|---|---|
| OS | Ubuntu 22.04 LTS / Debian 12 | Ubuntu 24.04 LTS |
| CPU | 1 vCPU | 2 vCPU |
| RAM | 1 GB (+ 2 GB Swap wajib untuk build) | 2 GB – 4 GB (+ 2 GB Swap) |
| Disk | 20 GB SSD | 40 GB SSD |
| DNS | A Record domain & `www` mengarah ke IP VPS | Sama |

### 1.1 Update sistem & buat Swap 2 GB (sangat penting bila RAM VPS <= 2 GB)

Saat menjalankan `npm run build`, Vite + Nitro membutuhkan ~1,2–1,5 GB RAM. Tanpa swap, VPS 1 GB bisa mengalami *Out of Memory (OOM)*.

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git unzip ca-certificates gnupg ufw

# Cek apakah swap sudah ada (lewati bila sudah >= 2G)
free -h

# Buat swap 2 GB (jalankan jika swap masih 0)
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 1.2 (Disarankan) Setel zona waktu server ke WIB (`Asia/Jakarta`)

> Catatan: Aplikasi selalu menyimpan timestamp DB dalam UTC dan mengonversi tampilan ke WIB secara mandiri, tetapi log Nginx/PM2/Cron jauh lebih mudah dibaca bila jam VPS memakai `Asia/Jakarta`.

```bash
sudo timedatectl set-timezone Asia/Jakarta
```

---

## 2. Instalasi Node.js 20 LTS, PM2, MySQL, Nginx, & Certbot

### 2.1 Node.js 20 LTS (`>= 20.19.0`) & PM2

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # Pastikan >= v20.19.0
npm -v    # Pastikan >= 10.x

sudo npm install -g pm2
pm2 -v
```

### 2.2 MySQL Server 8

```bash
sudo apt install -y mysql-server
sudo systemctl enable --now mysql
sudo mysql_secure_installation
```

> Bila VPS memakai **MariaDB**, pastikan versinya **>= 10.5** agar dukungan `CHECK (JSON_VALID(...))` dan `DATETIME(3)` berjalan penuh.

### 2.3 Nginx & Certbot (SSL Let's Encrypt)

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo systemctl enable --now nginx
```

---

## 3. Konfigurasi Firewall (UFW)

Pastikan hanya SSH, HTTP (80), dan HTTPS (443) yang terbuka ke publik. Port `3000` (Nitro) dan `3306` (MySQL) **tidak boleh** terbuka ke internet.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

---

## 4. Setup Database MySQL & User Aplikasi

Masuk ke MySQL sebagai `root`:

```bash
sudo mysql
```

Jalankan perintah SQL berikut (ganti `GANTI_PASSWORD_DB_KUAT` dengan kata sandi acak panjang):

```sql
CREATE DATABASE IF NOT EXISTS rohkris
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'rohkris_app'@'127.0.0.1'
  IDENTIFIED BY 'GANTI_PASSWORD_DB_KUAT';

-- Instalasi baru menggunakan database/schema.sql yang sudah lengkap 100%,
-- sehingga user aplikasi cukup hak baca/tulis data pada database rohkris.
GRANT SELECT, INSERT, UPDATE, DELETE ON rohkris.* TO 'rohkris_app'@'127.0.0.1';
FLUSH PRIVILEGES;
EXIT;
```

> **Catatan untuk upgrade dari database lama:** Jika VPS memulihkan dump database versi lama sebelum November 2026, jalankan migrasi SQL memakai user `root` MySQL terlebih dahulu (lihat bagian [Update Aplikasi](#12-prosedur-update-aplikasi--troubleshooting)).

---

## 5. Clone Repository & Direktori Penyimpanan Persisten

Pisahkan folder unggahan (`/var/lib/rohkris/...`) di **luar** folder aplikasi (`/var/www/rohkris`) agar foto kegiatan dan berkas pendaftaran peserta tidak pernah ikut terhapus saat rebuild/redeploy.

```bash
sudo mkdir -p /var/www/rohkris /var/lib/rohkris/uploads /var/lib/rohkris/form-uploads /var/backups/rohkris
sudo chown -R "$USER:$USER" /var/www/rohkris /var/lib/rohkris /var/backups/rohkris
chmod 750 /var/lib/rohkris/uploads /var/lib/rohkris/form-uploads /var/backups/rohkris

cd /var/www/rohkris
git clone https://github.com/Kevinnn911/Rohkris-Penus.git .
```

> **Peringatan Penting:** `FORM_UPLOAD_DIR` (`/var/lib/rohkris/form-uploads`) **TIDAK BOLEH** berada di dalam `UPLOAD_DIR` (`/var/lib/rohkris/uploads`). Aplikasi akan sengaja menolak akses apabila kedua folder tersebut bertumpuk demi mencegah kebocoran berkas pribadi peserta ke rute publik `/uploads/*`.

---

## 6. Konfigurasi Environment Produksi (`.env`)

### 6.1 Generate 3 kunci rahasia acak unik

Jalankan perintah berikut untuk membuat 3 kunci kriptografi terpisah (simpan baik-baik hasil `ADMIN_SECRET_KEY` karena menjadi kunci URL login panel admin):

```bash
echo "ADMIN_SECRET_KEY=$(node -e 'console.log(crypto.randomUUID())')"
echo "TICKET_SIGNING_SECRET=$(openssl rand -hex 32)"
echo "FORM_TOKEN_SECRET=$(openssl rand -hex 32)"
```

### 6.2 Buat dan edit berkas `.env`

```bash
cd /var/www/rohkris
cp .env.example .env
chmod 600 .env
nano .env
```

Isi `.env` sesuai konfigurasi produksi Anda (sesuaikan domain, password DB, kunci rahasia, dan SMTP):

```env
# --- Server Produksi ---
NODE_ENV=production
NITRO_HOST=127.0.0.1
NITRO_PORT=3000
DB_POOL_LIMIT=20

# --- Database MySQL ---
DATABASE_HOST=127.0.0.1
DATABASE_PORT=3306
DATABASE_NAME=rohkris
DATABASE_USER=rohkris_app
DATABASE_PASSWORD=GANTI_PASSWORD_DB_KUAT

# --- Domain Publik (WAJIB https:// tanpa garis miring di akhir) ---
NUXT_PUBLIC_SITE_URL=https://rohkrissmkpluspnb.biz.id

# --- Folder Penyimpanan Persisten (TERPISAH) ---
UPLOAD_DIR=/var/lib/rohkris/uploads
FORM_UPLOAD_DIR=/var/lib/rohkris/form-uploads

# --- Kunci Keamanan (Isi dengan hasil langkah 6.1) ---
ADMIN_SECRET_KEY=ISI-UUID-DARI-LANGKAH-6-1
TICKET_SIGNING_SECRET=ISI-HEX-64-KARAKTER-DARI-LANGKAH-6-1
TICKET_SIGNING_SECRET_PREVIOUS=
FORM_TOKEN_SECRET=ISI-HEX-64-KARAKTER-DARI-LANGKAH-6-1

# --- Batas Laju Pendaftaran (aman untuk NAT Wi-Fi sekolah: 350 / 10 menit / IP) ---
FORM_RATE_LIMIT_SUBMIT_PER_IP=350

# --- Email Konfirmasi & Pengiriman E-Tiket (Opsional tapi sangat disarankan) ---
MAIL_FROM="Rohkris SMK Penus <noreply@rohkrissmkpluspnb.biz.id>"
MAIL_TRANSPORT=smtp
SMTP_HOST=smtp.domainanda.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=noreply@rohkrissmkpluspnb.biz.id
SMTP_PASS=GANTI_PASSWORD_SMTP
```

> **Catatan Email:**
> - Jika belum memiliki akun SMTP, kosongkan `MAIL_FROM` dan `SMTP_*`. Situs dan E-Tiket tetap berjalan 100% normal (peserta langsung mendapat E-Tiket PNG di layar selesai dan tautan permanennya).
> - Jika memakai Gmail/Google Workspace SMTP, gunakan **App Password** 16 karakter pada `SMTP_PASS` (`SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`).
> - **Jangan pernah** menaruh rahasia pada variabel berawalan `NUXT_PUBLIC_`, dan **jangan pernah** commit `.env` ke Git.

---

## 7. Install Dependensi, Build Produksi, Impor Skema, & Buat Super Admin

```bash
cd /var/www/rohkris

# 1. Install dependensi sesuai package-lock.json
npm ci

# 2. Impor skema lengkap MySQL (memakai user root MySQL untuk CREATE TABLE & TRIGGER)
sudo mysql rohkris < database/schema.sql

# 3. (Opsional) Verifikasi tabel sudah terbuat (seharusnya 15 tabel)
sudo mysql -e "USE rohkris; SHOW TABLES;"

# 4. Build produksi Nuxt 4 (Nitro node-server -> .output/server/index.mjs)
npm run build

# 5. Buat akun Super Admin pertama (interaktif: masukkan email, nama, password min 10 karakter)
npm run admin:buat
```

> **Catatan `npm run admin:buat`:**
> - Skrip otomatis membaca `.env` di folder `/var/www/rohkris`.
> - Jika suatu saat semua super admin lupa kata sandi, jalankan kembali `npm run admin:buat` dengan email yang sama untuk mengatur ulang kata sandinya secara aman.

---

## 8. Menjalankan Aplikasi dengan PM2

```bash
cd /var/www/rohkris

# Jalankan menggunakan ecosystem.config.cjs
pm2 start ecosystem.config.cjs --env production

# Cek status & log awal
pm2 status
pm2 logs rohkris-web --lines 40 --nostream

# Simpan daftar proses & aktifkan auto-start saat VPS reboot
pm2 save
pm2 startup
```

> Jalankan perintah `sudo env PATH=...` yang dicetak oleh `pm2 startup`, lalu jalankan `pm2 save` sekali lagi.

### Mengapa PM2 WAJIB `instances: 1` (fork mode)?

`ecosystem.config.cjs` sudah dikunci ke `exec_mode: "fork"`, `instances: 1`, dan `max_memory_restart: "1G"`. **Jangan ubah ke cluster mode (`instances: "max"`)** karena:
1. Mutex pencegah *overbooking* kuota (`withFormWriteLock`) berjalan per proses Node.js.
2. Cache LRU PNG E-Tiket (`png-cache.ts`) & antrean email berbatas konkurensi (`email-queue.ts`) dirancang untuk satu proses agar RAM & koneksi SMTP terkendali.
3. Pembatas percobaan gerbang admin (`gate-crypto.ts`) disimpan in-memory per proses.

Satu instance Node.js 20 dengan pool MySQL 20 koneksi + cache PNG LRU sanggup menangani ratusan siswa mendaftar bersamaan dan puluhan panitia memindai QR secara paralel dengan sangat ringan.

---

## 9. Konfigurasi Nginx Reverse Proxy & SSL HTTPS

### 9.1 Tambahkan zona rate-limit di `/etc/nginx/nginx.conf`

Edit `/etc/nginx/nginx.conf` dan sisipkan dua baris berikut **di dalam blok `http { ... }`**:

```nginx
    limit_req_zone $binary_remote_addr zone=rohkris_gate:10m rate=10r/m;
    limit_req_zone $binary_remote_addr zone=rohkris_png:10m rate=60r/m;
```

### 9.2 Buat Virtual Host `/etc/nginx/sites-available/rohkris`

```bash
sudo nano /etc/nginx/sites-available/rohkris
```

Salin konfigurasi berikut (ganti `rohkrissmkpluspnb.biz.id` bila memakai domain lain):

```nginx
# Blok default untuk menolak permintaan ber-Host tidak dikenal (anti Host-header poisoning)
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    return 444;
}

server {
    listen 80;
    listen [::]:80;
    server_name rohkrissmkpluspnb.biz.id www.rohkrissmkpluspnb.biz.id;

    # Wajib >= 10m agar unggahan foto admin (5 MB) & berkas formulir (10 MB) tidak kena 413
    client_max_body_size 10m;
    server_tokens off;

    # Lindungi gerbang admin dengan rate-limit Nginx
    location ^~ /admin/gate/ {
        limit_req zone=rohkris_gate burst=5 nodelay;
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Lindungi endpoint render PNG E-Tiket
    location ~ ^/tiket/[^/]+/png$ {
        limit_req zone=rohkris_png burst=20 nodelay;
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
    }

    # Semua rute publik, API, & panel admin
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
    }
}
```

### 9.3 Aktifkan konfigurasi & pasang SSL Let's Encrypt

```bash
# Nonaktifkan site default Nginx agar tidak bentrok dengan default_server di atas
sudo rm -f /etc/nginx/sites-enabled/default

# Aktifkan site Rohkris
sudo ln -sf /etc/nginx/sites-available/rohkris /etc/nginx/sites-enabled/rohkris
sudo nginx -t
sudo systemctl reload nginx

# Pasang sertifikat SSL HTTPS gratis + auto-redirect HTTP -> HTTPS
sudo certbot --nginx -d rohkrissmkpluspnb.biz.id -d www.rohkrissmkpluspnb.biz.id
```

### 9.4 Tambahkan HSTS pada blok `listen 443 ssl`

Setelah Certbot selesai memodifikasi `/etc/nginx/sites-available/rohkris`, buka kembali berkas tersebut dan tambahkan baris berikut di dalam blok `server { listen 443 ssl; ... }`:

```nginx
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

Lalu uji dan muat ulang Nginx:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

---

## 10. Verifikasi Wajib Pasca-Deploy (Checklist)

Jalankan perintah berikut dari terminal VPS (ganti domain sesuai `.env`):

```bash
DOMAIN="https://rohkrissmkpluspnb.biz.id"

# 1. Halaman publik harus HTTP 200 & memuat header keamanan (CSP, X-Frame-Options)
curl -sI "$DOMAIN/" | grep -iE "^HTTP/|content-security-policy|x-frame-options|x-content-type-options"

# 2. Akses /admin & /admin/login TANPA kunci WAJIB mengembalikan 404 Not Found + no-store
curl -sI "$DOMAIN/admin" | grep -iE "^HTTP/|cache-control"
curl -sI "$DOMAIN/admin/login" | grep -iE "^HTTP/|cache-control"

# 3. Robots & Sitemap harus mengarah ke domain HTTPS (bukan localhost)
curl -s "$DOMAIN/robots.txt"
curl -s "$DOMAIN/sitemap.xml" | head -n 20

# 4. Uji pratinjau og:image (harus URL absolut https://...)
curl -s "$DOMAIN/" | grep -oE 'property="og:image"[^>]*content="[^"]+"'
```

Lalu lakukan uji manual di browser:
- [ ] Buka `https://<DOMAIN>/` di ponsel dan desktop — tampilan rapi, tanpa error di console.
- [ ] Buka `https://<DOMAIN>/admin/gate/<ADMIN_SECRET_KEY>` — otomatis diarahkan ke `/admin/login` dan bisa login dengan akun super admin yang dibuat di Langkah 7.
- [ ] Uji buat 1 kegiatan draft + unggah poster → pastikan poster muncul normal di `/uploads/...`.
- [ ] Uji formulir pendaftaran internal + unduh E-Tiket PNG (dan cek email masuk bila SMTP diisi).
- [ ] Uji pindai QR di `/admin/kegiatan/[id]/scan` melalui HP (kamera wajib berjalan lancar karena sudah HTTPS).
- [ ] Kirim link situs ke WhatsApp untuk memastikan pratinjau gambar (`og:image`) dan judul tampil rapi.

---

## 11. Jadwal Backup Otomatis (Cron Harian)

Buat skrip backup `/usr/local/bin/backup-rohkris.sh`:

```bash
sudo tee /usr/local/bin/backup-rohkris.sh > /dev/null <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/var/backups/rohkris"
STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

# 1. Backup Database MySQL (konsisten tanpa mengunci tabel InnoDB)
mysqldump --single-transaction --routines --triggers rohkris | gzip > "$BACKUP_DIR/db-${STAMP}.sql.gz"

# 2. Backup seluruh foto publik & berkas peserta privat
tar -czf "$BACKUP_DIR/storage-${STAMP}.tar.gz" -C /var/lib/rohkris uploads form-uploads

# 3. Simpan backup 14 hari terakhir saja agar disk tidak penuh
find "$BACKUP_DIR" -type f -mtime +14 -delete
EOF

sudo chmod 700 /usr/local/bin/backup-rohkris.sh
```

Tambahkan ke cron root (`sudo crontab -e`) agar berjalan setiap pukul 02.30 WIB:

```cron
30 2 * * * /usr/local/bin/backup-rohkris.sh >> /var/log/backup-rohkris.log 2>&1
```

---

## 12. Prosedur Update Aplikasi & Troubleshooting

### 12.1 Cara Update Aplikasi Saat Ada Commit Baru di GitHub

```bash
cd /var/www/rohkris

# 1. Backup singkat database sebelum update
sudo /usr/local/bin/backup-rohkris.sh || true

# 2. Tarik kode terbaru
git pull origin main

# 3. Jika ada berkas migrasi baru di database/migrations/, jalankan memakai root MySQL
# ls -la database/migrations/
# sudo mysql rohkris < database/migrations/<nama-file-baru>.sql

# 4. Install dependensi (jika berubah), build ulang, dan reload PM2
npm ci
npm run build
pm2 reload ecosystem.config.cjs --env production
pm2 logs rohkris-web --lines 30 --nostream
```

### 12.2 Cara Rotasi Kunci E-Tiket Tanpa Membatalkan Tiket Lama

Jika suatu saat ingin mengganti `TICKET_SIGNING_SECRET` saat ada acara berjalan:
1. Pindahkan nilai lama `TICKET_SIGNING_SECRET` ke `TICKET_SIGNING_SECRET_PREVIOUS` di `.env`.
2. Isi nilai baru (`openssl rand -hex 32`) ke `TICKET_SIGNING_SECRET`.
3. Jalankan `pm2 reload ecosystem.config.cjs --env production`.
4. Tiket baru ditandatangani kunci baru, sedangkan tiket lama tetap sah dipindai dan diunduh!

### 12.3 Troubleshooting Cepat

| Gejala | Penyebab Umum | Solusi |
|---|---|---|
| `/admin` atau `/admin/login` tampil **404** | Memang dirancang demikian (*fail-closed*) | Masuk lewat `https://<DOMAIN>/admin/gate/<ADMIN_SECRET_KEY>` |
| Unggah poster / berkas kena **413 Request Entity Too Large** | `client_max_body_size` Nginx masih default `1m` | Pastikan `client_max_body_size 10m;` terpasang di Nginx lalu `sudo systemctl reload nginx` |
| Kamera scanner QR tidak menyala di HP | Situs masih HTTP (bukan HTTPS) atau dibuka di dalam WebView WhatsApp/Instagram | Wajib HTTPS (`certbot --nginx`) dan buka panel scanner lewat Chrome/Safari langsung |
| `npm run build` mati (*Killed*) | RAM VPS <= 1 GB tanpa Swap | Tambahkan Swap 2 GB (Langkah 1.1) |
| Pesan *"Website belum terhubung ke database"* | `.env` belum dimuat atau MySQL belum aktif | Cek `sudo systemctl status mysql`, pastikan `.env` terisi benar, dan jalankan via `pm2 start ecosystem.config.cjs --env production` |
| Error `403 Permintaan lintas origin ditolak` saat login | Header `Host` / `X-Forwarded-Proto` tidak diteruskan Nginx | Pastikan seluruh `proxy_set_header` di Langkah 9.2 lengkap dan `NUXT_PUBLIC_SITE_URL` memakai `https://` |
| Lupa kata sandi Super Admin | - | Jalankan `cd /var/www/rohkris && npm run admin:buat` dan masukkan email admin yang sama |
