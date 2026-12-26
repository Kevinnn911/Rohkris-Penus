# Catatan Perbaikan Bug (Bug Tracking & Resolution)

## [HIGH] Kartu Kategori Hilang / Kosong Saat Navigasi Cepat Carousel

* **Priority:** HIGH
* **Location:** `components/site/KategoriFleksibel.tsx`
* **Severity:** High (Functional & Visual Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pada implementasi carousel berbasis array statis 24 kartu (tripled list), navigasi cepat (*rapid click*) atau interupsi transisi sebelum event `transitionend` selesai menyebabkan `trackIndex` bertambah terus hingga melewati batas indeks (>= 24).
  2. Ketika `trackIndex` keluar dari batas array, seluruh kartu terdorong keluar layar (`offset < -8000px`) dan tidak ada elemen kartu yang cocok dengan slot aktif, menyebabkan area carousel tampak putih/kosong.
  3. Event `onTransitionEnd` mengalami *event bubbling* dari transisi properti CSS elemen anak (seperti `min-height`, `opacity`, `background-color`), sehingga proses teleportasi terpicu lebih awal secara prematur.
* **Solution:**
  1. Merombak struktur carousel menjadi model *Virtual Sliding Window* 7 slot `[-3, -2, -1, 0, 1, 2, 3]` berbasis `activeIndex` dengan operasi *modulo* terhadap total kategori.
  2. Menerapkan *navigation lock/throttle* (`isNavigatingRef`) dengan batas waktu cadangan (*failsafe timer*) sebesar 480ms untuk mencegah *race condition* akibat klik cepat.
  3. Menyaring `handleTransitionEnd` dengan validasi ketat `e.target === e.currentTarget`.
  4. Finalisasi state secara atomik dan bebas lonjakan (*zero-jump swap*) saat transisi selesai, menjamin kartu 100% selalu ada di layar dalam kondisi apa pun.
* **Target Deadline:** Selesai (19 Oktober 2026)

## [HIGH] Koneksi Database MySQL Gagal (connect ECONNREFUSED 127.0.0.1:3306)

* **Priority:** HIGH
* **Location:** `lib/data/public.ts`, `.env.local`
* **Severity:** High (Database Connectivity / Runtime Exception)
* **Status:** Resolved
* **Root Cause:**
  1. Service / daemon MySQL di komputer lokal (`127.0.0.1:3306`) belum dalam status aktif saat Next.js dev server berjalan dan melakukan fetching data publik (`getSiteSettings`, `events`, `news_posts`, dsb.).
  2. Laragon yang terinstal di `C:\laragon` belum dijalankan atau service MySQL di dalamnya belum di-*start*.
* **Solution:**
  1. Mengaktifkan daemon MySQL Laragon (`C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqld.exe --defaults-file=C:\laragon\bin\mysql\mysql-8.4.3-winx64\my.ini`).
  2. Memverifikasi koneksi port TCP 3306 terbuka dan kredensial database `rohkris_app` di database `rohkris_dev` terhubung dengan valid.
  3. Memvalidasi endpoint publik halaman utama dan rute lainnya merespons dengan HTTP 200 tanpa galat `ECONNREFUSED`.
* **Target Deadline:** Selesai (20 Oktober 2026)

## [HIGH] Guncangan Visual Pasca-Transisi pada Carousel Kategori

* **Priority:** HIGH
* **Location:** `components/site/KategoriFleksibel.tsx`
* **Severity:** Medium (Visual Jerk / Post-Transition Animation Glitch)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pada arsitektur virtual window 7 slot sebelumnya, saat translasi fisik selesai (pada t = 500ms), fungsi penyelesaian navigasi melakukan *state swap* dengan mereset `targetSlot` kembali ke `0` dan menggeser `activeIndex`.
  2. Karena elemen DOM pada slot 0 (yang sebelumnya berstatus samping/rendah) tiba-tiba menerima kelas aktif/tinggi sementara slot 1 (yang baru saja membesar) menerima kelas samping, transisi CSS `transition-all duration-500` pada kedua elemen kartu tersebut terpicu kembali untuk kedua kalinya (*secondary transition*). Pengguna melihat pergeseran selesai diikuti oleh guncangan/tarikan ulang ukuran kartu.
  3. Container carousel tidak memiliki *min-height* yang terkunci, sehingga perbedaan tinggi kartu selama transisi dapat memicu pergeseran vertikal (*layout shift*).
* **Solution:**
  1. Mengadopsi arsitektur *Infinite Continuous Track* dengan 3 set kartu terangkai (`extendedList` = 3 x total kategori) dan indeks aktif berjangkar di set tengah.
  2. Setiap kartu mempertahankan identitas dan DOM node uniknya sendiri, sehingga kartu yang bergerak ke tengah membesar sekali dan tetap pada posisinya tanpa pernah memicu *secondary morphing* atau pertukaran data slot yang mendadak.
  3. Menerapkan *silent boundary wrap*: saat batas indeks set terlampaui, pemindahan koordinat translasi terjadi secara instan dengan `transition: none` dan `requestAnimationFrame`, sehingga tidak terjadi lonjakan visual atau kedipan.
  4. Mengunci `min-h-[18.5rem] sm:min-h-[24.5rem]` pada viewport carousel untuk mengeliminasi *layout shift* vertikal 100%.
* **Target Deadline:** Selesai (20 Oktober 2026)

## [HIGH] Guncangan Visual Khusus Transisi Batas Tab 8 ke Tab 1

* **Priority:** HIGH
* **Location:** `components/site/KategoriFleksibel.tsx`
* **Severity:** Medium (Boundary Wrap Glitch)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pada trek 3 set sebelumnya, transisi dari tab 8 ke tab 1 (`currentIndex` 15 ke 16) langsung memicu normalisasi boundary `target = curr - total` (16 ke 8) tepat saat timer 500ms berakhir.
  2. Karena kartu pada indeks 8 sebelumnya berada di luar viewport dengan skala kecil dan opasitas rendah, perpindahan `currentIndex` ke 8 memaksa kartu indeks 8 bermutasi menjadi kartu aktif. Properti CSS kartu yang memiliki durasi transisi aktif memicu animasi pembesaran mendadak dari off-screen, sehingga tampak terjadi guncangan tepat pada pergantian dari tab 8 ke tab 1.
* **Solution:**
  1. Menerapkan arsitektur *5-Set Continuous Buffer Track* (5 x total kategori) dengan titik awal di Set 2 (`currentIndex = 2 * total`).
  2. Transisi dari tab 8 ke tab 1 (indeks 23 ke 24) kini menjadi pergeseran antar-elemen tetangga fisik murni di dalam array DOM tanpa memicu reset boundary atau teleportasi koordinat sama sekali.
  3. Mematikan seluruh transisi CSS (`transition-none`) pada kontainer kartu dan sub-elemen anak saat `isTransitioning === false`, memastikan tidak ada sisa transisi CSS liar yang dapat terpicu di luar durasi aktif 500ms.
* **Target Deadline:** Selesai (20 Oktober 2026)

## [MEDIUM] Hentakan Instan (Tidak Halus) Saat Kursor Hover ke Kartu Samping Putih

* **Priority:** MEDIUM
* **Location:** `components/site/KategoriFleksibel.tsx`
* **Severity:** Medium (Visual Defect / Missing Hover Transition)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Saat carousel dalam status diam (*resting / not sliding*), variabel `transitionClass` bernilai `"transition-none"` untuk menonaktifkan transisi pergeseran.
  2. Akibatnya, ketika kursor diarahkan (*hover*) ke kartu putih (`isInteractive`), perubahan gaya transformasi `hover:-translate-y-1 hover:scale-[0.91] hover:shadow-lift` langsung melompat seketika (*instant jump* 0ms) tanpa adanya interpolasi waktu CSS. Saat kursor keluar, kartu juga jatuh kembali seketika tanpa kelembutan.
* **Solution:**
  1. Menerapkan transisi bertingkat adaptif pada `cardTransition`:
     - `600ms ease-[cubic-bezier(0.16,1,0.3,1)]` saat pergeseran slide carousel aktif (`isTransitioning === true`).
     - `300ms ease-[cubic-bezier(0.16,1,0.3,1)]` saat kartu dalam keadaan diam untuk melayani efek *hover & unhover* kursor mouse secara cair.
     - `none` hanya selama 1 frame siklus normalisasi silent boundary.
  2. Mengikat efek hover dengan `group` dan `group-hover` pada kontainer kartu, badge, dan ikon sehingga seluruh sub-elemen terangkat dan bertransisi secara kompak dan elegan.
* **Target Deadline:** Selesai (20 Oktober 2026)

## [HIGH] Analisis Google PageSpeed Insights Gagal ("Tidak dapat memuat URL / Periksa validitas URL")

* **Priority:** HIGH
* **Location:** cPanel Web Server (LiteSpeed / ModSecurity / Imunify360) & `lib/env.ts` (`NEXT_PUBLIC_SITE_URL`)
* **Severity:** High (SEO & Performance Audit Blocker)
* **Status:** Identified (Action Plan Documented)
* **Root Cause:**
  1. Proteksi Firewall / WAF / Bot Shield di shared hosting cPanel IDWebHost (LiteSpeed Anti-Bot, Imunify360, atau ModSecurity) mendeteksi request otomatis dari IP pool Google Cloud / crawler Google PageSpeed Insights (Lighthouse) sebagai bot atau traffic luar negeri mencurigakan, sehingga koneksi ditolak atau dicegat verifikasi captcha/JS challenge.
  2. Variabel lingkungan `NEXT_PUBLIC_SITE_URL` belum terdefinisi secara efektif pada environment server cPanel (Node.js App), menyebabkan `app/robots.ts` dan metadata `metadataBase` menghasilkan URL kanonikal dan sitemap fallback ke `http://localhost:3000/sitemap.xml` di lingkungan produksi.
* **Solution:**
  1. Menggunakan audit performa Lighthouse langsung melalui Chrome DevTools (`F12` > Tab Lighthouse > "Analyze page load") yang berjalan di sisi klien pengguna (bukan cloud Google) sehingga terbebas dari blokir firewall server.
  2. Mengonfigurasi variabel `NEXT_PUBLIC_SITE_URL=https://rohkrissmkpenus.web.id` pada cPanel > "Setup Node.js App" lalu me-restart aplikasi.
  3. Mengajukan tiket / whitelist ke penyedia hosting (IDWebHost) untuk mengizinkan request dari Googlebot / Google PageSpeed Insights / Google Cloud IP range, atau menonaktifkan aturan ModSecurity / Anti-Bot yang memblokir Google crawler.
* **Target Deadline:** 22 Oktober 2026

## [HIGH] Tampilan Tab Browser Chrome Menampilkan Ikon Bumi Default (Favicon Hilang / 404)

* **Priority:** HIGH
* **Location:** `app/layout.tsx`, `public/`, `app/`
* **Severity:** High (Branding & Browser UI Recognition Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Root segment Next.js App Router belum mendefinisikan properti `icons` di dalam objek `metadata` pada `app/layout.tsx`.
  2. Direktori `public/` dan `app/` belum memiliki berkas aset favicon standar (`favicon.ico`, `icon.png`, `apple-icon.png`).
  3. Browser Google Chrome yang memuat situs web tidak menemukan tag `<link rel="icon">` dan mengalami kegagalan 404 saat melakukan direct fetching ke `/favicon.ico`, sehingga Chrome otomatis menampilkan ikon globe/bumi bawaan (*fallback default icon*).
* **Solution:**
  1. Membuat generator otomatis `scripts/generate-favicons.mjs` berbasis `sharp` untuk mengekstrak dan mengoptimalkan gambar beresolusi tinggi `Logo.png` (1.27 MB, 1254x1254px) menjadi multi-resolusi yang sangat ringan dan presisi:
     - `favicon.ico`: format multi-frame (16x16, 32x32, 48x48) dengan channel RGBA (~7.6 KB) yang kompatibel penuh dengan Turbopack compiler.
     - `icon.png`: resolusi 32x32 (~2.3 KB) untuk desktop browser tab.
     - `apple-icon.png`: resolusi 180x180 (~34 KB) untuk Apple Touch Device.
     - `icon-192.png` & `icon-512.png`: untuk manifest PWA dan Android Chrome.
     - `Logo.png` (512x512) di dalam direktori `public/`.
  2. Menempatkan berkas favicon ganda pada direktori `app/` (konvensi file-based Next.js App Router) dan `public/` (fallback akses berkas statis web server).
  3. Memperbarui `metadata.icons` pada `app/layout.tsx` dengan konfigurasi rel icon, shortcut, dan apple-touch-icon.
* **Target Deadline:** Selesai (22 Oktober 2026)

## [HIGH] Internal Server Error (500) pada Rute /admin/login di Lingkungan Produksi cPanel

* **Priority:** HIGH
* **Location:** `proxy.ts`, `app/admin/gate/[key]/route.ts`
* **Severity:** High (Crash / 500 Internal Server Error)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pada `proxy.ts`, baris `const response = NextResponse.next({ request });` menyertakan argumen `{ request }` yang tidak valid. Di lingkungan standalone Node.js produksi cPanel, Next.js memeriksa `request.headers` dan melempar eksepsi fatal `Error: request.headers must be an instance of Headers`.
  2. `proxy.ts` mengimpor `lib/auth/gate-crypto.ts` yang memuat dependensi modul bawaan Node.js (`node:crypto`) dan `lib/env.ts`, yang dapat memicu crash runtime pada eksekusi proxy Next.js.
  3. Akibat unhandled error pada fungsi `proxy`, seluruh permintaan HTTP yang cocok dengan pola matcher `["/admin", "/admin/:path*"]` langsung terhenti dan menyajikan pesan teks `Internal Server Error` (status 500).
* **Solution:**
  1. Menyederhanakan `proxy.ts` menjadi *zero-dependency*: menghapus impor `node:crypto` dan modul eksternal.
  2. Memperbaiki pemanggilan `NextResponse.next()` tanpa argumen invalid sehingga berjalan mulus tanpa error.
  3. Mengalihkan parameter kueri `?key=...` langsung ke Route Handler `/admin/gate/:key` via `NextResponse.redirect`. Route Handler berjalan di runtime Node.js penuh dan bertugas memvalidasi kunci serta menyetel cookie HttpOnly `rohkris_admin_gate` secara aman.
  4. Memvalidasi bahwa akses tanpa kunci ke `/admin/login` mengembalikan status 404 (Halaman Tidak Ditemukan) secara bersih, sementara akses dengan kunci valid menyetel cookie dan membuka halaman form login (HTTP 200).
* **Target Deadline:** Selesai (22 Oktober 2026)
## [HIGH] Galat RangeError WebAssembly Out of Memory saat npm run build di Terminal cPanel & Broken Symlinks Standalone

* **Priority:** HIGH
* **Location:** Terminal cPanel (`/home/pvote/rohkris`), `.next/standalone`, `scripts/pack-standalone.mjs`
* **Severity:** High (Build Failure & Production 500 Error)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Batasan memori CloudLinux pada shared hosting cPanel (`vmi2435571`) membatasi alokasi memori WebAssembly, sehingga eksekusi `npm run build` langsung memicu `unhandledRejection RangeError: WebAssembly.instantiate(): Out of memory: Cannot allocate Wasm memory for new instance`.
  2. Saat build standalone dikompilasi pada workstation Windows, Next.js / Turbopack membuat symlink berkas untuk modul `mysql2-3d80281e5ed34ca6` yang merujuk ke path absolut Windows (`C:\Best Project\Rohkris\node_modules\mysql2`). Ketika diekstrak di server Linux cPanel, symlink tersebut rusak (*broken link*) sehingga runtime Node.js gagal memuat modul `mysql2/promise` (Error: Cannot find module).
  3. Berkas `server.js` dan manifes `required-server-files.json` memuat path absolut Windows yang tidak dikenali pada struktur filesystem Linux cPanel (`/home/pvote/rohkris`).
* **Solution:**
  1. Membuat skrip otomatis `scripts/pack-standalone.mjs` yang melakukan dereference pada seluruh symlink menjadi berkas fisik riil, menyematkan folder `mysql2` lengkap pada seluruh jalur resolusi `node_modules` internal Next.js.
  2. Menormalisasi path absolut Windows (`C:\Best Project\Rohkris`) menjadi path Linux cPanel (`/home/pvote/rohkris`) pada `server.js` dan berkas manifes server.
  3. Memastikan seluruh route module dinamis (`/admin/gate/[key]`, `/kegiatan`) dan chunk server disalin lengkap ke `.next/standalone/.next/server`.
  4. Mengompresi seluruh paket siap pakai menjadi `rohkris-next.zip` (17.80 MB) menggunakan utilitas `tar.exe` bawaan, termasuk trigger restart LiteSpeed Passenger `tmp/restart.txt`.
* **Target Deadline:** Selesai (22 Oktober 2026)

## [HIGH] Internal Server Error (500) pada Rute Dinamis /kegiatan dan /admin/login Akibat Modul Hash Turbopack mysql2

* **Priority:** HIGH
* **Location:** `package.json` (build script), `lib/env.ts`, `scripts/pack-build.ps1`
* **Severity:** High (Crash / 500 Internal Server Error & Security Hardening)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Kompilasi build Next.js 16 menggunakan Turbopack secara default menghasilkan chunk server yang memuat dependensi database melalui nama modul ber-hash (`require("mysql2-3d80281e5ed34ca6/promise")`). Modul ini hanya tersedia di direktori temporer `.next/node_modules/` dan bergantung pada symlink sistem berkas Windows yang patah/tidak terbaca saat diekstrak di server Linux CloudLinux cPanel.
  2. Saat rute dinamis SSR dieksekusi (`/kegiatan` memuat `searchParams` dan `/admin/login` membaca cookie), modul `mysql2` gagal dimuat sehingga memicu eksepsi `Failed to load external module mysql2-3d80281e5ed34ca6/promise` dan mengembalikan respons HTTP 500 Internal Server Error.
  3. Terdapat fallback default kunci admin yang di-hardcode pada fungsi `getAdminSecretKey()` di `lib/env.ts` dan tercantum di `.env.example`, yang berpotensi membuka gerbang login tanpa perlindungan jika environment variable tidak diisi.
  4. Skrip pemaketan lama memakai `Compress-Archive` yang menghasilkan path berkas ber-backslash (`\`) Windows dan mengemas seluruh folder `.next`, bukan hanya folder `.next/standalone`.
* **Solution:**
  1. Mengubah script `build` pada `package.json` menjadi `next build --webpack` untuk memastikan webpack bundler menghasilkan pemanggilan modul polos `require("mysql2/promise")` dari `.next/standalone/node_modules/mysql2`.
  2. Menghapus fallback kunci rahasia di `lib/env.ts` sehingga sistem menolak akses secara mutlak (*fail-closed*) apabila `ADMIN_SECRET_KEY` tidak dikonfigurasi.
  3. Menghapus rute `app/api/debug-status/route.ts` dan direktori `app/api/`.
  4. Menulis ulang `scripts/pack-build.ps1` menggunakan `tar.exe` bawaan dengan forward slash (`/`), hanya mengemas `.next/standalone` beserta folder `static` dan `public`, serta mengabaikan berkas kredensial, `.env*`, storage, dan tests.
  5. Memvalidasi dengan pengujian unit Vitest (72 test lolos), `npm run typecheck`, `npm run lint`, dan pengujian curl lokal pada standalone server port HTTP production (status 200 untuk `/`, `/kegiatan`, 404 untuk `/admin/login` tanpa kunci, dan 307 ke `/` jika kunci tidak valid).
* **Target Deadline:** Selesai (22 Oktober 2026)

## [HIGH] Pengalihan Gerbang Admin Mengarah ke 0.0.0.0:3000 (ERR_ADDRESS_INVALID) Akibat Reverse Proxy Passenger

* **Priority:** HIGH
* **Location:** `proxy.ts`, `app/admin/gate/[key]/route.ts`
* **Severity:** High (Access Blocker / ERR_ADDRESS_INVALID)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pada lingkungan hosting cPanel yang dijalankan via Phusion Passenger / LiteSpeed reverse proxy, daemon Node.js terikat pada socket internal `0.0.0.0:3000`. Nilai `request.url` pada NextRequest membawa origin internal tersebut.
  2. Pemanggilan `new URL("/admin/login", request.url)` pada Route Handler dan proxy Next.js menghasilkan URL mutlak `https://0.0.0.0:3000/admin/login` pada header `Location`.
  3. Browser klien yang menerima pengalihan tersebut gagal membuka halaman dengan error `ERR_ADDRESS_INVALID` karena alamat IP `0.0.0.0` bukan alamat tujuan yang valid untuk navigasi peramban.
* **Solution:**
  1. Membuat fungsi utilitas `getPublicOrigin(request)` pada `proxy.ts` dan `app/admin/gate/[key]/route.ts` yang membaca `x-forwarded-host`, `host`, dan `x-forwarded-proto`.
  2. Menolak host jika mengandung `0.0.0.0` dan otomatis mengalihkannya ke domain publik resmi (`process.env.NEXT_PUBLIC_SITE_URL` atau fallback `"https://rohkrissmkpenus.web.id"`).
  3. Memvalidasi bahwa seluruh redirect gerbang admin mengembalikan `Location: https://rohkrissmkpenus.web.id/admin/login`, bukan `0.0.0.0`.
* **Target Deadline:** Selesai (22 Oktober 2026)


## [MEDIUM] Galat Console React Controlled vs Uncontrolled Input pada TextField Admin

* **Priority:** MEDIUM
* **Location:** `components/admin/Fields.tsx` (`TextField`)
* **Severity:** Medium (React Runtime Console Error on `/admin/kegiatan/baru` & `/admin/berita/baru`)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Komponen `TextField` pada `components/admin/Fields.tsx` menyetel `defaultValue={defaultValue ?? ""}` secara tanpa syarat pada elemen `<input>`, kemudian menyebarkan properti `{...rest}` di bawahnya.
  2. Ketika komponen pemanggil seperti `FormEvent` atau `FormBerita` mengontrol input secara eksplisit menggunakan `value={judul}` dan `value={slug}`, elemen `<input>` menerima kedua properti `defaultValue=""` dan `value={...}` secara bersamaan, yang memicu galat React 19: `TextField contains an input of type text with both value and defaultValue props`.
* **Solution:**
  1. Memeriksa apakah properti `rest.value !== undefined` (`terkontrol`) di dalam `TextField`.
  2. Hanya menyetel `defaultValue={defaultValue ?? ""}` apabila `rest.value === undefined` (`defaultValue={terkontrol ? undefined : (defaultValue ?? "")}`), sehingga input terkontrol hanya menerima `value` dan input tak-terkontrol hanya menerima `defaultValue`.
* **Target Deadline:** Selesai (3 November 2026)

## [HIGH] Celah Pemindaian Tiket Lintas Kegiatan (Cross-Event Ticket Scan) & Verifikasi HMAC Signature QR

* **Priority:** HIGH
* **Location:** `lib/actions/scan-admin.ts`, `lib/tickets/ticket-code.ts`, `components/admin/tiket/PindaiTiket.tsx`
* **Severity:** High (Security & Business Logic Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Fungsi `periksaKodeTiket(scannedText)` tidak menerima maupun memvalidasi parameter `expectedEventId`, dan komponen `PindaiTiket` tidak mengirimkan `eventId` saat memanggil `periksaKodeTiket`. Akibatnya, tiket dari Kegiatan A yang dipindai di halaman pemindai Kegiatan B tetap dinyatakan valid.
  2. Meskipun payload QR menyertakan HMAC SHA-256 signature (`ROHKRIS:TICKET:<code>:<sig>`), fungsi `periksaKodeTiket` sebelumnya hanya mengekstrak `<code>` melalui `parseScannedTicketCode` tanpa memverifikasi kecocokan `<sig>`.
* **Solution:**
  1. Menambahkan fungsi `verifyScannedQrSignature(scannedText)` di `lib/tickets/ticket-code.ts` menggunakan perbandingan konstanta waktu (`timingSafeEqual`) terhadap `signTicketCode(code)` untuk menolak payload QR yang dimodifikasi atau memiliki signature tidak valid.
  2. Memperbarui `periksaKodeTiket(scannedText, expectedEventId)` di `lib/actions/scan-admin.ts` dan `PindaiTiket.tsx` untuk memvalidasi `ticket.event_id === expectedEventId` dan menampilkan pesan penolakan spesifik apabila tiket berasal dari kegiatan lain.
* **Target Deadline:** Selesai (3 November 2026)

## [HIGH] Mode Penukaran Tiket "Semua Sekaligus" (`all_in_one`) Tidak Diterapkan saat Pemindaian QR

* **Priority:** HIGH
* **Location:** `lib/actions/scan-admin.ts`, `app/(admin-protected)/admin/kegiatan/[id]/scan/page.tsx`, `components/admin/tiket/PindaiTiket.tsx`
* **Severity:** High (Functional Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pengaturan `ticket_redemption_mode` (`"flexible"` vs `"all_in_one"`) telah disimpan di tabel `event_forms`, tetapi tidak dibaca oleh `periksaKodeTiket` maupun diteruskan ke halaman pemindai `/admin/kegiatan/[id]/scan`.
  2. Akibatnya, meskipun admin memilih mode "Semua Sekaligus (Otomatis)", pemindai tetap mengharuskan panitia menekan tombol konfirmasi secara manual.
* **Solution:**
  1. Membaca `ticket_redemption_mode` dari `event_forms` di dalam `periksaKodeTiket` dan meneruskannya ke `PindaiTiket` dari `scan/page.tsx`.
  2. Apabila `redemptionMode === "all_in_one"` dan tiket belum sepenuhnya digunakan, `periksaKodeTiket` langsung mengeksekusi `claimAll(ticket.id, auth.admin.id)` secara atomik, mengembalikan flag `autoConfirmed: true`, dan menampilkan notifikasi konfirmasi otomatis beserta badge mode aktif di antarmuka pemindai.
* **Target Deadline:** Selesai (3 November 2026)

## [HIGH] Risiko Kegagalan Transaksi Database Akibat Nama Peserta > 120 Karakter atau Kunci Kupon Duplikat

* **Priority:** HIGH
* **Location:** `lib/tickets/ticket-code.ts`, `lib/tickets/data.ts`, `lib/forms/definition-schema.ts`, `lib/actions/formulir-publik.ts`
* **Severity:** High (Database Transaction Rollback Risk)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Kolom `event_tickets.attendee_name` bertipe `VARCHAR(120)`, sedangkan pertanyaan `short_text` mengizinkan hingga 500 karakter (`FORM_LIMITS.shortTextMax`). Nama > 120 karakter menyebabkan galat MySQL `Data too long for column 'attendee_name'`.
  2. Tabel `ticket_benefits` memiliki constraint `UNIQUE KEY (ticket_id, benefit_key)` dengan `benefit_key VARCHAR(64)` dan `benefit_name VARCHAR(100)`. Jika admin menginput kunci kupon kembar, `issueTicketInTx` melempar `ER_DUP_ENTRY` yang disalahartikan oleh `kirimFormulir` sebagai duplikasi email peserta.
* **Solution:**
  1. Membatasi hasil `resolveAttendeeName` dan `issueTicketInTx` maksimal 120 karakter (`MAX_ATTENDEE_NAME_LENGTH`).
  2. Menambahkan validasi panjang maksimum (`key <= 64`, `name <= 100`) dan keunikan `key` (case-insensitive) pada `formSettingsSchema`, `parseBenefitsConfig`, serta `issueTicketInTx`.
  3. Memperketat penanganan `ER_DUP_ENTRY` di `kirimFormulir` agar hanya menampilkan pesan email terdaftar apabila galat berasal dari indeks `form_responses_dedupe_uq`.
* **Target Deadline:** Selesai (3 November 2026)

## [MEDIUM] E-Tiket Tidak Ditampilkan Kembali & Data Tiket Cadangan Admin Kurang Lengkap

* **Priority:** MEDIUM
* **Location:** `lib/actions/formulir-publik.ts` (`ubahJawaban`), `lib/tickets/data.ts` (`getEventTickets`), `app/(admin-protected)/admin/kegiatan/[id]/tiket/page.tsx`, `components/admin/tiket/ManajemenTiket.tsx`, `components/tiket/AksiUnduhTiket.tsx`, `app/globals.css`
* **Severity:** Medium (UX & Data Completeness Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Aksi `ubahJawaban` memperbarui nama peserta di `event_tickets`, tetapi tidak mengembalikan `ticket: ticketPayload` ke `LayarSelesai` maupun melampirkannya pada email konfirmasi perubahan.
  2. Modal "Tiket Cadangan Server" di `ManajemenTiket.tsx` belum meneruskan `attendeeEmail`, `attendeePhone`, `attendeeOrg`, `eventSummary`, `bannerUrl`, `price`, dan `orderId` ke `AksiUnduhTiket`, serta aksi `kirimUlangEmailTiket` mengirimkan definisi dan jawaban kosong.
  3. Teks panjang pada kanvas PNG `AksiUnduhTiket.tsx` belum memiliki pembatas lebar (`fitText`), dan fitur `window.print()` mencetak elemen navigasi halaman di luar kartu tiket.
* **Solution:**
  1. Memperbarui `ubahJawaban` agar memuat tiket peserta (atau menerbitkannya bila belum ada) dan menyertakan `ticketPayload` pada respons serta email konfirmasi.
  2. Memperkaya `getEventTickets` dan `kirimUlangEmailTiket` dengan data jawaban `form_responses` serta meneruskan seluruh metadata ke `KartuETiket` dan `AksiUnduhTiket`.
  3. Menambahkan fungsi `fitText` pada kanvas `AksiUnduhTiket.tsx`, aturan `@media print` khusus `#e-tiket-card` di `app/globals.css`, serta dukungan tombol `Escape` dan penggantian simbol `✕` dengan `<IconClose />` pada modal admin.
* **Target Deadline:** Selesai (3 November 2026)



## [HIGH] Pengiriman Email E-Tiket Terlewati Akibat Saklar send_confirmation Nonaktif & Domain Fallback Lama

* **Priority:** HIGH
* **Location:** `lib/actions/formulir-publik.ts`, `lib/forms/definition-schema.ts`, `lib/email/mailer.ts`, `lib/env.ts`, `proxy.ts`, `app/admin/gate/[key]/route.ts`
* **Severity:** High (Email Delivery & Production Domain Routing)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pengiriman email otomatis di `kirimFormulir` dan `ubahJawaban` hanya memeriksa `form.send_confirmation`, sementara bawaan `DEFAULT_FORM_SETTINGS.sendConfirmation` bernilai `false` dan saklar terkunci saat SMTP belum diisi. Akibatnya, meskipun `ticket_enabled` aktif dan SMTP kemudian diisi, formulir lama tetap memiliki `send_confirmation = 0` sehingga E-Tiket tidak dikirim ke email.
  2. Pada beberapa shared hosting Linux cPanel, koneksi keluar ke port SMTP (`465`) dapat diblokir oleh firewall lokal meskipun `/usr/sbin/sendmail` tersedia.
  3. Fallback domain produksi pada kode dan bundel `rohkris-build.zip` masih merujuk ke domain lama `https://rohkrissmkpenus.web.id` setelah migrasi ke `https://rohkrissmkpluspnb.biz.id`.
* **Solution:**
  1. Memperbarui syarat pengiriman email di `formulir-publik.ts` menjadi `(form.send_confirmation || isTicketEnabled) && email && isEmailConfigured()` dan menyetel `DEFAULT_FORM_SETTINGS.sendConfirmation = true`.
  2. Menambahkan fallback otomatis ke `/usr/sbin/sendmail` di `lib/email/mailer.ts` saat pengiriman SMTP gagal pada server Linux cPanel.
  3. Memperbarui seluruh fallback domain produksi ke `https://rohkrissmkpluspnb.biz.id` serta mengemas ulang `rohkris-build.zip`.
* **Target Deadline:** Selesai (3 November 2026)


## [HIGH] Kolom Input Nama Kupon Menyempit Ekstrem (w-full vs flex-1) & Ketidaksesuaian Label Kupon Tiket Terbit

* **Priority:** HIGH
* **Location:** `components/admin/formulir/PembangunFormulir.tsx`, `lib/tickets/ticket-code.ts`, `lib/tickets/sync.ts`, `lib/actions/formulir-admin.ts`
* **Severity:** High (UI Layout Defect & Data Synchronization Mismatch)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pada pengelola daftar kupon di `PembangunFormulir.tsx`, dua elemen `<input>` ditempatkan berdampingan dalam baris `flex` menggunakan konstanta kelas `kelasInputBuilder` yang diawali `"block w-full ..."`. Pada Tailwind CSS v4, kelas `w-full` pada kedua input mengalahkan proporsi `w-36` pada input kedua (`benefit.key`) dan menekan input pertama (`benefit.name`) yang tidak memiliki `min-w-0` menjadi kotak sempit (~32px). Akibatnya, admin mengetik nama kupon di kotak kedua (`key`, yang otomatis memfilter huruf kecil tanpa spasi seperti `konsumsi` / `photobooth`), sementara kotak pertama (`name`) masih menyimpan teks tersembunyi seperti `"1Kupon Konsumsi"` atau `"Kupon 2"`.
  2. Fungsi `parseBenefitsConfig` sebelumnya mengembalikan `DEFAULT_TICKET_BENEFITS` apabila array kupon bernilai kosong (`parsed.length === 0`), sehingga kegiatan murni ibadah/kehadiran tanpa kupon tetap dipaksa menerbitkan kupon Konsumsi & Souvenir.
  3. Penyimpanan ulang pengaturan formulir (`simpanFormulir`) hanya memperbarui JSON `event_forms.ticket_benefits_config`, tanpa menyinkronkan baris `ticket_benefits` pada tiket yang telah terbit sebelumnya.
* **Solution:**
  1. Menyederhanakan baris input kupon pada `PembangunFormulir.tsx` menjadi satu input **Nama Kupon** yang dibungkus `<div className="min-w-0 flex-1">`, mempertahankan `key` lama yang sudah tersimpan (`persistedBenefitKeys`) saat admin mengedit label, serta menghasilkan `key` bersih otomatis (`slugifyBenefitKey`) untuk kupon baru.
  2. Mengizinkan daftar 0 kupon (`[]`) secara eksplisit pada `parseBenefitsConfig` dan tombol hapus kupon di Form Builder.
  3. Menambahkan fungsi sinkronisasi transaksional `syncEventTicketBenefitsInTx` di dalam `simpanFormulir` untuk memperbarui nama kupon, menambahkan kupon baru (`unclaimed`), dan menghapus kupon yang dicabut (hanya yang berstatus `unclaimed`) pada seluruh tiket yang sudah terbit.
* **Target Deadline:** Selesai (3 November 2026)


## [HIGH] Pemindai Kamera Gagal Membaca Barcode 1D & Tidak Berfungsi pada Browser Non-Chromium / iOS

* **Priority:** HIGH
* **Location:** `components/admin/tiket/PindaiTiket.tsx`, `lib/tickets/visual.ts`, `lib/tickets/code128.ts`, `lib/tickets/scanner-client.ts`
* **Severity:** High (Critical Field Operations Blocker on Laptop & Mobile)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Komponen `PindaiTiket.tsx` sebelumnya hanya mengandalkan `window.BarcodeDetector` bawaan peramban yang dipanggil dengan `new BarcodeDetector({ formats: ["qr_code", "code_128"] })`. Pada Firefox, Safari macOS/iOS, serta banyak instalasi Chrome/Edge di Windows Laptop, API `BarcodeDetector` tidak tersedia atau melempar `TypeError` jika salah satu format tidak didukung OS, sehingga kamera menyala tetapi tidak pernah mendeteksi kode apa pun.
  2. Fungsi `generateBarcodeBars` sebelumnya menghasilkan pola garis dekoratif berbasis hash karakter, bukan simbol standar industri **ISO/IEC 15417 Code-128B** (tanpa Start Code B, tanpa Checksum Modulo-103, tanpa Stop pattern 13-modul, dan tanpa Quiet Zone 10-modul), sehingga pemindai barcode 1D standar tidak mungkin mendekodekannya menjadi kode tiket `ROH-...`.
  3. Kamera laptop memiliki fokus tetap jarak pendek dan kontras layar HP yang silau tanpa opsi memilih perangkat kamera atau mengunggah tangkapan layar tiket.
* **Solution:**
  1. Mengimplementasikan encoder & decoder standar **ISO/IEC 15417 Code-128B** murni di `lib/tickets/code128.ts` lengkap dengan Start B, Checksum Mod-103, Stop 13-modul, Quiet Zone 10-modul, serta decoder scanline adaptif blok lokal 4-orientasi (`0/90/180/270` derajat).
  2. Membangun mesin pemindai universal `lib/tickets/scanner-client.ts` yang menggabungkan `createSafeBarcodeDetector()`, `jsQR` murni JavaScript (`attemptBoth`), dan `decodeCode128FromRgba` (termasuk *crop* otomatis area stub kanan tiket lebar).
  3. Memperbarui `PindaiTiket.tsx` dengan pemilih kamera (`<select>`), fallback resolusi HD `getUserMedia`, fokus kontinu otomatis, serta fitur **"Pindai dari Gambar / Screenshot Tiket"**.
* **Target Deadline:** Selesai (3 November 2026)

## [HIGH] Perbedaan Jauh Tampilan E-Tiket di Email Dibandingkan Kartu E-Tiket Web / PNG

* **Priority:** HIGH
* **Location:** `lib/forms/email-template.ts`, `lib/tickets/png.ts`, `lib/tickets/email-assets.ts`, `app/(public)/tiket/[code]/page.tsx`, `lib/actions/formulir-publik.ts`, `lib/actions/scan-admin.ts`
* **Severity:** High (Visual Consistency & User Experience Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Klien surel (Gmail, Outlook, Yahoo, Apple Mail) memblokir `<canvas>`, SVG kompleks, dan CSS Grid modern, sehingga template surel sebelumnya memakai tabel vertikal sederhana yang hanya menampilkan QR Code tanpa strip ilustrasi pop-editorial, tanpa garis sobekan tiket fisik, tanpa angka tanggal besar `DD.MM`, tanpa Barcode 1D, dan tanpa tombol unduh berkas PNG.
* **Solution:**
  1. Membangun generator PNG server murni berbasis `node:zlib` (`lib/tickets/png.ts` & `lib/tickets/email-assets.ts`) untuk menyematkan gambar inline CID **QR Code** (`cid:ticket-qr-code`), **Barcode 1D Code-128B** (`cid:ticket-barcode-1d`), dan **Strip Pop-Editorial Bertepi Awan** (`cid:ticket-art-strip`).
  2. Merombak `buildConfirmationEmail` menjadi tata letak tabel HTML 3-kolom bergaya **Tear-Off Stub** yang seragam dengan kartu Web/PNG (dengan adaptasi tumpuk responsif otomatis pada layar ponsel <= 620px).
  3. Membuat halaman publik bertanda tangan HMAC `/tiket/[code]?sig=...` dan menyematkan tombol **"Buka & Unduh E-Tiket PNG Resolusi Penuh"** di dalam email konfirmasi maupun email kirim ulang admin.
* **Target Deadline:** Selesai (3 November 2026)

## [HIGH] Nama Anggota Rombongan Tidak Tercetak di Tiket & Belum Tersedianya Mode Pendaftaran Perwakilan Fleksibel

* **Priority:** HIGH
* **Location:** `database/migrations/2026-11-kolektif-perwakilan.sql`, `lib/forms/collective.ts`, `lib/tickets/data.ts`, `lib/tickets/sync.ts`, `components/formulir/FormulirPublik.tsx`, `components/tiket/KartuETiket.tsx`, `components/tiket/AksiUnduhTiket.tsx`, `components/admin/formulir/PembangunFormulir.tsx`
* **Severity:** High (Business Logic, Quota Accuracy, & Ticket Completeness Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Skema `event_tickets` sebelumnya mengunci constraint `UNIQUE KEY (response_id)` dengan satu kolom `attendee_name` dan kupon berstatus biner tunggal (`unclaimed`/`claimed`), serta `resolveAttendeeName` hanya mengambil satu jawaban teks pendek pertama. Akibatnya, saat 1 perwakilan mendaftarkan beberapa teman dalam satu formulir, hanya nama perwakilan yang muncul di tiket, kuota hanya terhitung 1 orang, dan kupon konsumsi hanya berlaku untuk 1 orang.
  2. Selain itu, pola pencocokan nomor telepon lama (`/(wa|...)/i` tanpa batas kata `\b`) berisiko mencocokkan kata bahasa Indonesia yang memuat suku kata `"wa"` seperti `"Nama Perwakilan"` atau `"Siswa"`.
* **Solution:**
  1. Membangun **Mode Pendaftaran Perwakilan / Kolektif** yang dapat diaktifkan/dinonaktifkan (`ON/OFF`) per kegiatan di Pembangun Formulir, lengkap dengan blok input **Data Perwakilan Pendaftar (PJ)** (Nama + No. WhatsApp yang dapat diklik panitia via `wa.me`) dan repeater dinamis **Daftar Peserta**, serta opsi penerbitan `group_single` (1 tiket rombongan memuat seluruh daftar peserta & kupon `Nx`) maupun `per_participant` (tiket terpisah per anggota).
  2. Memperbarui kanvas ekspor PNG (`AksiUnduhTiket.tsx`) dengan kalkulasi tinggi dinamis pra-render agar daftar peserta rombongan berapa pun jumlahnya tidak pernah menabrak tanggal besar atau terpotong.
  3. Menambahkan tabel `ticket_participants`, kolom kuantitas `total_qty`/`claimed_qty` pada `ticket_benefits`, auto-migrasi skema `ensureExtendedFormTicketSchema()`, sinkronisasi mundur `syncCollectiveTicketsForEventInTx` untuk memperbarui respons lama secara otomatis, serta batas kata `\b` pada deteksi kolom nomor WhatsApp.
* **Target Deadline:** Selesai (3 November 2026)


## [HIGH] Galat "Akun database tidak memiliki izin untuk tindakan ini" (`ER_TABLEACCESS_DENIED_ERROR`) Saat Menyimpan Pengaturan Formulir

* **Priority:** HIGH
* **Location:** `lib/db/ensure-collective-schema.ts`, Hak Akses User MySQL cPanel (`MySQL Databases -> Manage User Privileges`)
* **Severity:** High (Database DDL Permission Blocker)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Akun user MySQL aplikasi di cPanel dikonfigurasi sesuai panduan hak minimum (`SELECT, INSERT, UPDATE, DELETE` tanpa hak DDL `ALTER, CREATE, INDEX, REFERENCES`).
  2. Ketika admin menekan **Simpan** pada Pembangun Formulir, `ensureExtendedFormTicketSchema()` menjalankan pernyataan `ALTER TABLE` dan `CREATE TABLE IF NOT EXISTS` untuk membuat kolom/tabel Mode Perwakilan. MySQL menolak perintah DDL tersebut dengan `ER_TABLEACCESS_DENIED_ERROR` (`ALTER command denied`), bahkan apabila skema diimpor lewat phpMyAdmin karena MySQL memeriksa hak `ALTER` sebelum memeriksa `ER_DUP_FIELDNAME`.
* **Solution:**
  1. Pada cPanel **MySQL Databases -> Current Databases**, menambahkan izin `ALTER`, `CREATE`, `INDEX`, dan `REFERENCES` (atau `ALL PRIVILEGES`) pada user database aplikasi agar auto-migrasi skema berjalan otomatis tanpa hambatan.
  2. Menambahkan pemeriksaan pra-kondisi berbasis `SELECT` ke `INFORMATION_SCHEMA` (`isSchemaAlreadyComplete()`) di `lib/db/ensure-collective-schema.ts` sehingga apabila seluruh kolom dan tabel sudah tersedia, aplikasi langsung melewati eksekusi DDL `ALTER`/`CREATE` sama sekali.
* **Target Deadline:** Selesai (3 November 2026)


## [HIGH] Email E-Tiket Tidak Masuk Otomatis Saat Pendaftaran (Hanya Masuk Saat Klik Manual di Panel Admin)

* **Priority:** HIGH
* **Location:** `lib/actions/formulir-publik.ts`, `lib/forms/rate-limit.ts`, `lib/tickets/ticket-code.ts`
* **Severity:** High (Critical Registration Notification Failure)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pada aksi publik `kirimFormulir` dan `ubahJawaban`, pengiriman email sebelumnya dibungkus di dalam callback latar belakang `after(async () => { ... })` (`jadwalkanEmail`), sedangkan tombol "Kirim Ulang Email" di panel Admin (`kirimUlangEmailTiket`) menjalankan `await sendEmail(...)` secara sinkron. Pada lingkungan produksi Linux cPanel (LiteSpeed / Phusion Passenger), eksekusi asinkron pasca-respons HTTP berisiko dihentikan atau ditangguhkan oleh worker proses sebelum koneksi SMTP selesai.
  2. Fungsi `jadwalkanEmail` menerapkan pembatas kuota ketat `countEmailsTo(emailNorm) < EMAIL_PER_ADDRESS_PER_DAY` (maksimal `3` email per alamat dalam 24 jam). Ketika alamat email yang sama digunakan lebih dari 3 kali untuk pendaftaran atau pengujian, pengiriman dilewati secara diam-diam dan status dicatat sebagai `'failed'`, sedangkan tombol kirim manual Admin tidak memiliki batasan tersebut.
  3. Pemeriksaan `form.ticket_enabled !== false` pada kolom MySQL `TINYINT(1)` (`0` atau `1`) tidak mengevaluasi angka `0` sebagai `false`.
* **Solution:**
  1. Mengganti `jadwalkanEmail` berbasis `after()` dengan fungsi sinkron `await kirimEmailKonfirmasiLangsung(...)` yang dilengkapi batas waktu aman `18.000ms` (`sendEmailWithTimeout`) serta pencatatan langsung `email_status` (`'sent'` / `'failed'`) dan `email_sent_at`.
  2. Menghapus pembatas harian per alamat email (`EMAIL_PER_ADDRESS_PER_DAY`) di `lib/forms/rate-limit.ts` dan mengandalkan pembatas anti-spam berbasis IP jaringan (`submit` & `edit`).
  3. Memperbaiki evaluasi boolean `form.ticket_enabled` serta menambahkan fallback `resolveAttendeeEmail(answers, definition)`.
* **Target Deadline:** Selesai (4 November 2026)

## [HIGH] Tautan "Ubah Jawaban" Muncul Secara Bawaan Setelah Pendaftaran Selesai

* **Priority:** HIGH
* **Location:** `lib/forms/definition-schema.ts`, `database/schema.sql`, `lib/db/ensure-collective-schema.ts`, `lib/data/forms.ts`, `components/admin/formulir/PembangunFormulir.tsx`
* **Severity:** High (Business Rule & Data Integrity Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Nilai bawaan `DEFAULT_FORM_SETTINGS.allowEdit` bernilai `true` dan skema tabel `event_forms.allow_edit` memiliki `DEFAULT 1`, sehingga setiap formulir kegiatan otomatis menerbitkan `editToken` dan menampilkan kartu **"Tautan untuk mengubah jawaban"** di bagian bawah layar selesai pendaftaran maupun di dalam email.
* **Solution:**
  1. Mengubah bawaan `DEFAULT_FORM_SETTINGS.allowEdit` menjadi `false` dan `allow_edit TINYINT(1) NOT NULL DEFAULT 0` pada `database/schema.sql`.
  2. Menambahkan migrasi otomatis satu kali `ensureAllowEditDefaultOffOnce()` (dengan penanda `site_settings.key = 'migration_allow_edit_default_off_v1'`) untuk menonaktifkan `allow_edit = 0` pada seluruh kegiatan eksisting tanpa menimpa pengaturan apabila Admin mengaktifkannya kembali di kemudian hari.
  3. Memperjelas label dan keterangan saklar fleksibel ON/OFF **"Izinkan peserta mengubah respons setelah dikirim (Opsional)"** pada tab Pengaturan Pembangun Formulir.
* **Target Deadline:** Selesai (4 November 2026)

## [HIGH] Perbedaan Tampilan Email antara Desktop & Handphone serta Visual Tiket Email Tidak 100% Sama dengan Tiket Asli

* **Priority:** HIGH
* **Location:** `lib/tickets/canvas2d.ts`, `lib/tickets/render-ticket-png.ts`, `lib/tickets/email-assets.ts`, `lib/forms/email-template.ts`, `app/(public)/tiket/[code]/png/route.ts`, `components/tiket/KartuETiket.tsx`, `components/tiket/AksiUnduhTiket.tsx`
* **Severity:** High (Cross-Device Email Rendering & Brand Visual Fidelity Defect)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Template email sebelumnya merekonstruksi tiket menggunakan tabel HTML 3-kolom dengan aturan `@media only screen and (max-width: 620px)` yang menyembunyikan strip tengah (`.ticket-strip-col { display: none }`) dan menumpuk kolom secara vertikal di layar HP, serta terinversi menjadi hitam-hijau oleh fitur auto *Dark Mode* aplikasi email ponsel.
  2. Karena keterbatasan CSS email client, tabel HTML tidak mampu menampilkan lekukan awan organik 5 gelombang (*scalloped wave*), *punch notch* setengah lingkaran di garis sobekan, foto poster terpotong kurva, maupun tipografi `Poppins` yang sama persis dengan tiket asli, serta masih menyertakan tabel rincian jawaban formulir di bawah tiket.
* **Solution:**
  1. Membangun mesin perender tunggal `renderTicketPng` berbasis rasterizer vektor 2D murni TypeScript (`SoftwareCanvas2D` + `opentype.js` + font `Poppins` & `JetBrains Mono` `.ttf` + decoder JPEG/PNG/WebP murni JS + `node:zlib`) yang menghasilkan gambar kartu E-Tiket `1800 x H` piksel 100% identik dengan bingkai luar gading `#f3f3f1` anti-Dark-Mode.
  2. Menyematkan gambar PNG kartu E-Tiket asli langsung di badan email (`cid:e-tiket-card-1..N`) tanpa `@media` pemecah kolom dan tanpa tabel rincian jawaban pada email bertiket, sehingga tampilan di Desktop dan Handphone 100% seragam.
  3. Menghubungkan komponen web `KartuETiket` dan `AksiUnduhTiket` ke endpoint bertanda tangan HMAC `/tiket/[code]/png?sig=...` agar tiket di web, file unduhan PNG, dan email benar-benar berasal dari satu sumber gambar yang 100% kembar identik.
* **Target Deadline:** Selesai (4 November 2026)


## [HIGH] Halaman Pendaftaran Menampilkan "Tanpa Pendaftaran" Saat Formulir Hanya Berisi Mode Perwakilan (PJ)

* **Priority:** HIGH
* **Location:** `lib/events/status.ts`, `lib/data/forms.ts`, `lib/db/types.ts`, `lib/tickets/ticket-code.ts`, `components/admin/formulir/PembangunFormulir.tsx`
* **Severity:** High (Registration Flow Blocker)
* **Status:** Resolved (Production Ready)
* **Root Cause:** `hitungStatus()` menganggap formulir internal dengan `question_count = 0` sebagai formulir kosong dan mengembalikan `tanpa_pendaftaran`. Ringkasan formulir (`summaryFromRow` / `lampirkanFormulir`) tidak membawa informasi `collective_enabled`, sehingga blok Data Perwakilan (PJ) & Daftar Peserta yang sebenarnya bisa diisi diabaikan. Akibatnya halaman `/kegiatan/[slug]/daftar` menampilkan "Tanpa Pendaftaran", tombol Daftar Sekarang hilang, dan Server Action ikut menolak kiriman.
* **Solution:** Menambahkan `collectiveEnabled` ke `InternalFormSummary`, membaca kolom `collective_enabled` di lapisan data (dengan query cadangan), dan memakai aturan `questionCount > 0 || collectiveEnabled` lewat `hasFillableInternalForm()`. Formulir dengan 0 pertanyaan DAN Mode Kolektif mati tetap `tanpa_pendaftaran`. Ditambah fallback keterangan kelas peserta untuk tiket dan petunjuk yang jelas di builder admin.
* **Target Deadline:** Selesai (4 November 2026)


## [HIGH] Pengulangan Karakter Acak pada Generator Kode Tiket (`randomBytes(4)` untuk 6 Karakter)

* **Priority:** HIGH
* **Location:** `lib/tickets/ticket-code.ts`, `tests/unit/ticket-designs.test.ts`
* **Severity:** High (Cryptographic Entropy & Ticket Uniqueness Weakness)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Fungsi `generateTicketCode()` sebelumnya memanggil `randomBytes(4)` tetapi melakukan iterasi `for (let i = 0; i < 6; i += 1)` dengan indeks melingkar `bytes[i % bytes.length]`.
  2. Akibatnya, karakter ke-5 (`i = 4`) selalu identik dengan karakter ke-1 (`i = 0`), dan karakter ke-6 (`i = 5`) selalu identik dengan karakter ke-2 (`i = 1`), sehingga akhiran 6 karakter selalu berpola `ABCDAB` dan ruang kombinasi menyusut dari $32^6 = 1.073.741.824$ menjadi hanya $32^4 = 1.048.576$ kombinasi.
* **Solution:**
  1. Mengganti sumber byte acak menjadi `randomBytes(6)` dengan pengindeksan langsung `bytes[i]! % chars.length` terhadap alfabet 32 simbol non-ambigu (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`, bebas bias modulo karena $256 \bmod 32 = 0$).
  2. Menambahkan pengujian otomatis 200 kode tiket berturut-turut di `tests/unit/ticket-designs.test.ts` untuk memverifikasi ketiadaan kolisi serta memastikan akhiran 2 karakter terakhir tidak lagi menduplikasi 2 karakter pertama.
* **Target Deadline:** Selesai (29 November 2026)


## [P1] Perbaikan Galat ESM Loader `protocol 'c:'` pada `nuxt dev` di Windows

* **Location:** `nuxt.config.ts` (`nitro.alias.h3` dan `nitro.externals.inline`)
* **Severity:** High (Memblokir pengembangan lokal `nuxt dev` pada sistem operasi Windows)
* **Status:** Fixed
* **Root Cause:** Alias `nitro.alias.h3` sebelumnya diarahkan ke direktori paket `nitroH3Dir` (`C:/.../node_modules/@nuxt/nitro-server/node_modules/h3`) alih-alih berkas *entry* ESM `dist/index.mjs`, sehingga pada mode `nuxt dev` (`.nuxt/dev/index.mjs`) Rollup menuliskan path drive Windows mentah tanpa skema `file://` yang ditolak ESM loader Node.js (`Received protocol 'c:'`).
* **Solution:** Mengarahkan `nitro.alias.h3` ke `nitroH3Entry` (`path.join(nitroH3Dir, "dist/index.mjs").replace(/\\/g, "/")`) dan memasukkannya ke `nitro.externals.inline` (`["opentype.js", nitroH3Entry]`), sambil mempertahankan `paths: { h3: [nitroH3Dir] }` untuk resolusi tipe TypeScript.
* **Target Deadline:** Selesai (2026-11-30)


## [P1] Pemuatan Otomatis `.env.local` pada Mode Pengembangan `nuxt dev` & Port Default `3000`

* **Location:** `nuxt.config.ts`, `package.json` (`scripts.dev`)
* **Severity:** High (Koneksi database lokal pada `.env.local` tidak terbaca otomatis saat menjalankan `nuxt dev`)
* **Status:** Fixed
* **Root Cause:** Berbeda dengan Next.js yang otomatis memuat `.env.local`, Nuxt CLI (`nuxt dev`) secara bawaan hanya memuat berkas `.env`, sehingga konfigurasi `DATABASE_*` dan `ADMIN_SECRET_KEY` di `.env.local` tidak terbaca dan memunculkan pemberitahuan *"Website belum terhubung ke database"*.
* **Solution:** Menambahkan pemuatan aman `process.loadEnvFile(".env.local")` di awal `nuxt.config.ts` apabila berkas `.env.local` tersedia (tanpa menimpa variabel environment yang sudah ditetapkan), serta mengembalikan `scripts.dev` pada `package.json` ke `"nuxt dev"` (port standar `3000`).
* **Target Deadline:** Selesai (2026-11-30)


## [P2] Pergeseran Awal (Left Shift / CLS) pada Carousel "Pilih Kategori" Saat Refresh Halaman

* **Location:** `app/components/site/KategoriFleksibel.vue`, `app/assets/css/main.css`
* **Severity:** Medium (Visual layout shift pada first paint / SSR sebelum hidrasi klien)
* **Status:** Fixed
* **Root Cause:** `KategoriFleksibel.vue` sebelumnya menginisialisasi lebar kontainer secara statis di JavaScript (`containerWidth = ref(1000)`) untuk menghitung `translate3d(...)` dalam satuan piksel. Saat SSR pada layar desktop (`max-w-7xl`, lebar dalam `1216px`), offset terhitung sebagai `-5494px` (pusat di `500px` alih-alih `608px`), sehingga seluruh jajaran 3 kartu tergeser `108px` ke kiri (dan tepi kiri kartu sebelumnya terpotong `-13.6px` oleh `overflow-x-clip`) hingga hidrasi klien selesai dan `onMounted()` mengukur lebar riil lalu melompatkannya kembali ke tengah.
* **Solution:** Mengganti perhitungan posisi berbasis `containerWidth` + `ResizeObserver` di JavaScript menjadi *centering* murni CSS Container Queries (`.kategori-carousel-viewport { container-type: inline-size; }`, `.kategori-carousel-track` dengan `--carousel-card-w: min(72cqi, 280px)` / `340px` pada `@container (min-width: 640px)` dan `translate3d(calc(50cqi - ...), 0, 0)`), sehingga posisi carousel tepat di tengah secara simetris sejak frame SSR pertama tanpa lonjakan hidrasi maupun *reflow* JS.
* **Target Deadline:** Selesai (2026-11-30)


## [P0] Pemisahan Rahasia Kriptografi, Hardening Gerbang Admin/CSRF, Proteksi Anti-SSRF/PNG Bomb, & Penegakan RBAC

* **Priority:** P0 (CRITICAL)
* **Location:** `server/utils/env.ts`, `server/utils/auth/*`, `server/middleware/01.security-and-gate.ts`, `server/routes/admin/gate/[key].get.ts`, `server/utils/tickets/png.ts`, `server/utils/tickets/canvas2d.ts`, `server/utils/http.ts`, `server/api/admin/*`, `server/routes/admin/kegiatan/[id]/respons/*`, `app/app.vue`, `server/utils/data/public.ts`
* **Severity:** Critical (Security, Access Control, & DoS Resilience)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Kunci gerbang `ADMIN_SECRET_KEY` dipakai ulang untuk HMAC E-Tiket dan token formulir tanpa mekanisme rotasi, perbandingan kunci gerbang belum constant-time dan belum memiliki IP throttling, serta ekstraksi IP klien mengambil entri paling kiri `X-Forwarded-For` yang mudah dipalsukan.
  2. Beberapa endpoint sensitif (`settings.put`, `events/[id].delete`, `form.put`, `responses.delete`, `csv.get`, `berkas/[fileId].get`, `resend-email.post`) hanya memeriksa autentikasi login tanpa pemeriksaan peran (`super_admin`/`admin`), serta `resend-email.post` berpotensi membocorkan pesan galat internal SMTP.
  3. Pemuatan poster eksternal di `canvas2d.ts` belum memblokir IP privat/metadata/DNS rebinding maupun redirect, decoder PNG di `png.ts` belum membatasi `maxOutputLength` dekompresi dan dimensi piksel, dan `parseMultipartToFormData` belum membatasi ukuran aliran *chunked*.
  4. Rute PII publik (`/tiket/**`, `/api/public/tickets/**`, `/api/public/forms/**`, `/kegiatan/*/daftar/**`) belum diberi header `Cache-Control: private, no-store`, dan `site_settings` publik belum memakai allowlist eksplisit.
* **Solution:**
  1. Memisahkan `TICKET_SIGNING_SECRET` (+ `TICKET_SIGNING_SECRET_PREVIOUS`) dan `FORM_TOKEN_SECRET`, menerapkan `timingSafeEqual` + IP throttling di `gate-crypto.ts`, mengekstrak IP klien dari `cf-connecting-ip`/`x-real-ip`/rightmost XFF, memperkuat `assertSameOrigin` dengan `Sec-Fetch-Site` dan fallback `Referer`, menerapkan `BASELINE_CSP_HEADER`, serta menyetel `no-store` pada seluruh rute PII dan `Referrer-Policy: no-referrer` pada rute gerbang/tiket.
  2. Menegakkan `requireRolesForApi(event, "super_admin", "admin")` pada seluruh endpoint administratif & unduhan respons sensitif serta menyamarkan galat internal pengiriman email.
  3. Menambahkan validasi DNS/IP privat/metadata + `redirect: "error"` + batas streaming pada pemuatan poster, pembatasan `IHDR`/dimensi/`maxOutputLength` pada decoder PNG, pembatasan aliran byte pada `parseMultipartToFormData`, sanitasi `\u003c` pada JSON-LD, serta allowlist 15 key publik pada `getSiteSettings()`.
* **Target Deadline:** Selesai (2026-11-30)


## [P0] Race Condition Kuota/Check-In Konkurensi Tinggi, Bottleneck Email/PNG, & Kendala Unduh WhatsApp WebView

* **Priority:** P0 (CRITICAL)
* **Location:** `server/utils/db/*`, `server/utils/forms/public-submit.ts`, `server/utils/forms/email-queue.ts`, `server/utils/forms/rate-limit.ts`, `server/utils/tickets/png-cache.ts`, `server/utils/tickets/data.ts`, `server/utils/tickets/sync.ts`, `server/routes/tiket/[code]/png.get.ts`, `app/components/tiket/*`, `app/components/formulir/*`, `app/composables/useTicketScanner.ts`
* **Severity:** Critical (Concurrency Data Integrity, Scalability, & Field Operations)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Pendaftaran serentak dari ratusan siswa di jaringan Wi-Fi sekolah (NAT IP tunggal) rentan terblokir rate limit lama, memicu *overbooking* kuota / kiriman ganda saat *double-tap*, menahan koneksi HTTP hingga 18 detik untuk pengiriman email SMTP sinkron, dan membebani CPU server akibat render PNG berulang tanpa cache.
  2. Operasi check-in dan klaim kupon oleh banyak panitia secara paralel sebelumnya membaca lalu memperbarui baris tanpa penguncian `FOR UPDATE` + cek `affectedRows`, memungkinkan klaim ganda atau status tidak konsisten.
  3. Di dalam WhatsApp WebView, tombol unduh Blob dengan `URL.revokeObjectURL` instan, `select-none` pada gambar tiket, pemotongan teks emoji/karakter kontrol pada perender PNG, serta nomor WA dengan karakter BiDi tak terlihat menghambat siswa saat mendaftar dan menyimpan E-Tiket.
* **Solution:**
  1. Menambahkan `DB_POOL_LIMIT` (default 20), `FORM_SUBMIT_RATE_LIMIT_PER_IP` (default 350/10m), `idempotency_key` unik pada `form_responses`, mutex per `formId` (`withFormWriteLock`), antrean email latar belakang terbatas (`MAX_CONCURRENT_JOBS = 2`, maks 5 lampiran CID PNG), serta cache LRU + *in-flight coalescing* + IP rate limit pada `/tiket/[code]/png`.
  2. Menjadikan seluruh fungsi mutasi tiket (`claimCheckin`, `claimParticipantCheckin`, `claimBenefit`, `claimAll`, dan auto-confirm `all_in_one`) atomik dalam transaksi `FOR UPDATE` + verifikasi `affectedRows`, menolak acara `cancelled`, dan mempercepat pemindai kamera QR lapangan (`liveVideo` 720px, guard stream leak, timeout 10 detik, cooldown 2,5 detik).
  3. Memperbaiki UX pendaftaran ponsel (`stripInvisiblePhoneChars` termasuk BiDi/NBSP, validasi berkas instan + kompresi JPEG otomatis, auto-save draft `sessionStorage`), sanitasi teks & proteksi layout pada perender PNG, serta unduhan PNG langsung + Web Share API + izin simpan tekan-tahan untuk WhatsApp WebView.
* **Target Deadline:** Selesai (2026-11-30)


## [P1] Cacat Aksesibilitas, Hidrasi SSR, Error State Palsu, & Pratinjau OpenGraph Relatif pada Halaman Publik

* **Priority:** P1 (HIGH)
* **Location:** `app/components/site/*`, `app/composables/useSlidingIndicator.ts`, `app/router.options.ts`, `app/pages/*`, `app/error.vue`, `app/app.vue`, `nuxt.config.ts`, `server/api/public/*`, `shared/utils/url.ts`, `app/pages/tiket/[code].vue`
* **Severity:** High (Accessibility, Mobile UX, Hydration Stability, & Social Sharing)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Carousel `KategoriFleksibel` sebelumnya mengekspos 39 tautan tersembunyi ke navigasi Tab dan mengikat `ArrowLeft`/`ArrowRight` secara global ke `window`; menu ponsel `Navbar` mendorong seluruh halaman ke bawah saat dibuka; modal `Lightbox` tidak menggunakan `Teleport` dan berisiko menyisakan kunci gulir `overflow: hidden`; `EventCard` tidak memiliki `relative` untuk tautan overlay `after:inset-0`; serta warna utilitas `crimson-*` tak terdefinisi muncul pada banner batal di `tiket/[code].vue`.
  2. Halaman daftar publik mengabaikan `error` dari `useAsyncData` (menampilkan state kosong palsu saat jaringan/DB terganggu), halaman detail menyamakan galat 5xx dengan 404, evaluasi tanggal klien `new Date()` berisiko menyebabkan *hydration mismatch*, dan `og:image` pada detail kegiatan/berita masih memakai path relatif `/uploads/...` sehingga gagal tampil di pratinjau tautan WhatsApp.
* **Solution:**
  1. Menambahkan `:inert`/`:tabindex` + guard *vertical swipe* pada `KategoriFleksibel`, overlay menu dapat digulir pada `Navbar`, `<Teleport to="body">` + *swipe* + dukungan media non-gambar pada `Lightbox`, pengukuran layout kebal transform pada `useSlidingIndicator`, `relative` pada `EventCard`, scrim kontras tinggi + `fetchpriority="high"` pada `HeroBackdrop`, `app/router.options.ts`, dan kelas `danger-*` valid pada `tiket/[code].vue`.
  2. Menampilkan `<UiErrorState>` dengan tombol `"Coba lagi"` yang berfungsi, membedakan error 404 vs 503 di halaman detail, mengirim `nowIso` dari server API, mengonversi seluruh `og:image`/`twitter:image` via `toAbsoluteUrl()` + fallback `${siteUrl}/gedung-sekolah.jpg`, menyeimbangkan grid bento beranda, menghapus Markdown mentah di beranda, serta memperbaiki judul duplikat `/tentang` dan metadata `app.head` di `nuxt.config.ts`.
* **Target Deadline:** Selesai (2026-11-30)


## [P0] Halaman Formulir Pendaftaran Publik, Ubah Jawaban, & Tab Per Respons Admin Tampil Kosong Akibat Tag Komponen Nuxt Tidak Ter-Resolve

* **Priority:** P0 (CRITICAL)
* **Location:** `app/pages/kegiatan/[slug]/daftar/index.vue`, `app/pages/kegiatan/[slug]/daftar/ubah/[token].vue`, `app/pages/admin/kegiatan/[id]/respons.vue`
* **Severity:** Critical (Core Registration & Admin Response Inspection Broken)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Sistem auto-import komponen Nuxt 4 secara otomatis melakukan deduplikasi prefiks direktori yang berulang dengan nama berkas komponen:
     - `app/components/formulir/FormulirPublik.vue` didaftarkan sebagai `FormulirPublik` (bukan `FormulirFormulirPublik`).
     - `app/components/admin/respons/ResponsIndividu.vue` didaftarkan sebagai `AdminResponsIndividu` (bukan `AdminResponsResponsIndividu`).
  2. Tiga halaman masih memanggil nama ganda yang tidak terdaftar (`<FormulirFormulirPublik>` pada halaman pendaftaran publik & ubah jawaban, serta `<AdminResponsResponsIndividu>` pada tab Per Respons di panel admin). Akibatnya Vue gagal me-resolve komponen pada runtime (`resolveComponent(...)`) dan merender elemen HTML kosong tanpa isi meskipun data formulir sudah tersimpan dan terbaca utuh dari database MySQL.
* **Solution:**
  1. Mengganti `<FormulirFormulirPublik>` menjadi `<FormulirPublik>` pada `app/pages/kegiatan/[slug]/daftar/index.vue` dan `app/pages/kegiatan/[slug]/daftar/ubah/[token].vue`.
  2. Mengganti `<AdminResponsResponsIndividu>` menjadi `<AdminResponsIndividu>` pada `app/pages/admin/kegiatan/[id]/respons.vue`.
  3. Menambahkan pengujian regresi otomatis pada `tests/unit/nuxt-ssr-shell.test.ts` yang memvalidasi seluruh tag komponen PascalCase di `app/**/*.vue` terhadap skema registrasi auto-import Nuxt 4 dan `.nuxt/components.d.ts`.
  4. Memverifikasi ulang melalui `npm test` (17 file, 207/207 lulus), `npm run typecheck`, `npm run lint`, dan `npm run build` dengan audit `.output/server/chunks/build/` mengonfirmasi nol komponen aplikasi yang tersisa sebagai `resolveComponent(...)`.
* **Target Deadline:** Selesai (2026-12-18)


## [P2] Kelas Warna Tidak Terdefinisi (`text-crimson-700`) pada Peringatan Salin Tautan di Layar Selesai Pendaftaran

* **Priority:** P2 (MEDIUM)
* **Location:** `app/components/formulir/LayarSelesai.vue`
* **Severity:** Medium (Visual / Feedback Aksesibilitas)
* **Status:** Resolved (Production Ready)
* **Root Cause:** Pesan peringatan saat salin tautan E-Tiket dan tautan ubah jawaban diblokir oleh browser/WebView masih memakai kelas utilitas `text-crimson-700`, padahal skala warna `crimson-*` tidak didefinisikan dalam `@theme` pada `app/assets/css/main.css` (skala warna bahaya/galat yang sah adalah `danger-*`), sehingga teks peringatan tampil tanpa warna galat.
* **Solution:** Mengganti seluruh `text-crimson-700` pada `app/components/formulir/LayarSelesai.vue` menjadi `text-danger-700` serta menambahkan pengujian regresi otomatis pada `tests/unit/operational-enhancements.test.ts`.
* **Target Deadline:** Selesai (2026-12-21)


## [P2] Tampilan Scrollbar Bawaan Browser & Kolom Aksi Tabel Admin Terpotong / Menumpuk Dua Baris

* **Priority:** P2 (MEDIUM)
* **Location:** `app/assets/css/main.css`, `app/layouts/admin.vue`, `shared/utils/admin-table-classes.ts`, `shared/utils/admin-button-classes.ts`, `app/pages/admin/kegiatan/index.vue`, `app/components/admin/AksiEvent.vue`, `app/pages/admin/berita/index.vue`, `app/components/admin/AksiBerita.vue`, `app/pages/admin/pengumuman/index.vue`, `app/components/admin/AksiPengumuman.vue`, `app/pages/admin/akses.vue`, `app/components/admin/AksiAdmin.vue`
* **Severity:** Medium (Visual Polish & Layout Integrity)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Bilah scrollbar bawaan sistem (track, thumb, dan tombol panah atas/bawah) tampil pada jendela utama, sidebar admin, dan kontainer tabel berlebih.
  2. Tabel **Kelola Kegiatan** menggunakan `min-w-[66rem]` (`1056px`) dan kolom aksi `min-w-[25rem]` dengan 6 tombol berukuran `44px` (`size-11`) dalam `flex-wrap`, sehingga pada layar laptop standar tombol aksi turun menjadi 2 baris yang tidak seimbang sekaligus terpotong di tepi kanan kartu tabel.
* **Solution:**
  1. Menyembunyikan tampilan bilah scroll secara global (`scrollbar-width: none`, `-ms-overflow-style: none`, dan `::-webkit-scrollbar { display: none; width: 0; height: 0; }`) pada `app/assets/css/main.css` untuk seluruh halaman publik maupun panel admin sambil tetap mempertahankan fungsi gulir penuh.
  2. Menyeragamkan tinggi tombol aksi tabel admin menjadi `36px` (`size-9` / `min-h-9`), menyusun seluruh tombol aksi dalam satu baris horizontal rapi (`flex-nowrap justify-end gap-1.5`) dengan perataan tengah vertikal (`align-middle`), menggabungkan tampilan tanggal & kategori secara ringkas pada kolom **Jadwal**, serta menghapus paksaan `min-w-[66rem]`/`min-w-[25rem]` pada tabel admin.
* **Target Deadline:** Selesai (2026-12-21)


## [P2] Perbaikan Thumbnail Video/Dokumen Galeri Admin, Pemilih 3 Peran Admin, Berita Terkait, & Konsistensi Galat/RBAC UI

* **Priority:** P2 (MEDIUM)
* **Location:** `app/pages/admin/galeri/index.vue`, `app/components/admin/AksiAdmin.vue`, `server/utils/data/public.ts`, `server/api/public/berita/[slug].get.ts`, `app/pages/berita/[slug].vue`, `app/components/admin/AksiBerita.vue`, `app/components/admin/AksiPengumuman.vue`, `app/components/admin/AksiMedia.vue`, `app/components/admin/AksiEvent.vue`, `app/components/admin/respons/AksiRespons.vue`, `app/components/admin/FormPengaturan.vue`, `app/components/admin/FormTambahAdmin.vue`, `app/pages/admin/kegiatan/[id]/index.vue`, `app/pages/admin/kegiatan/[id]/scan.vue`
* **Severity:** Medium (UI Correctness, RBAC UX, & Error Handling)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Halaman `admin/galeri/index.vue` selalu merender `<img :src="item.media_url">` meskipun tipe media `video` atau `document`, menyebabkan ikon gambar pecah.
  2. Komponen `AksiAdmin.vue` tidak menyediakan perpindahan peran antara `Editor` dan `Admin` walaupun backend `role.patch.ts` sudah mendukung ketiganya.
  3. Endpoint `berita/[slug].get.ts` mengembalikan `relatedPosts: []` dan halaman detail berita belum menampilkan seksi berita terkait maupun tombol bagikan.
  4. Beberapa aksi admin belum menggunakan `parseAdminFetchError`, tombol hapus kegiatan tetap tampil untuk `Editor`, dan halaman `scan.vue` tidak memiliki empty state bila formulir internal belum aktif.
* **Solution:**
  1. Memisahkan tampilan gambar vs kartu tautan ikon Video/Dokumen pada `admin/galeri/index.vue`.
  2. Mengganti tombol ubah peran terbatas pada `AksiAdmin.vue` dengan pemilih 3 peran lengkap (`Editor`, `Admin`, `Super Admin`).
  3. Menambahkan kueri `getRelatedNews` pada `server/utils/data/public.ts`, menghubungkannya di `berita/[slug].get.ts`, dan menampilkan tombol **Bagikan** serta kartu **Berita Lainnya** di `app/pages/berita/[slug].vue`.
  4. Menerapkan `parseAdminFetchError` secara seragam di seluruh aksi/form admin, menyembunyikan tombol hapus kegiatan bagi peran `Editor`, serta menambahkan `<AdminKosongAdmin>` pada `scan.vue`.
* **Target Deadline:** Selesai (2026-12-21)


## [P2] Bagian Pengaturan Email & SMTP Tidak Tampil bagi Peran `Admin` pada Halaman Pengaturan Situs

* **Priority:** P2 (MEDIUM)
* **Location:** `app/pages/admin/pengaturan.vue`, `app/components/admin/FormPengaturanEmail.vue`, `server/api/admin/mail-settings.get.ts`, `server/api/admin/mail-settings.put.ts`, `server/api/admin/mail-settings.delete.ts`, `server/api/admin/mail-settings/test.post.ts`
* **Severity:** Medium (RBAC Consistency / Admin UX)
* **Status:** Resolved (Production Ready)
* **Root Cause:** Halaman `Pengaturan Situs` (`settings.put.ts` & menu sidebar `admin.vue`) dapat diakses oleh peran `super_admin` dan `admin`, namun bagian `Pengaturan Email & SMTP` sebelumnya dibatasi hanya untuk `super_admin`, sehingga akun berperan `admin` melihat keterangan konfigurasi email pada judul halaman tetapi formulir SMTP-nya tersembunyi.
* **Solution:** Menyelaraskan izin endpoint `mail-settings` (`GET`/`PUT`/`DELETE`/`POST /test`) dan tampilan `AdminFormPengaturanEmail` pada `app/pages/admin/pengaturan.vue` untuk mengizinkan peran `super_admin` dan `admin` (tetap memblokir peran `editor` dengan HTTP 403), serta memperbarui pengujian di `tests/unit/mail-settings.test.ts`.
* **Target Deadline:** Selesai (2026-12-25)


## [P2] Ketidaksinkronan Guard UI `Editor`, Pintasan Dashboard, Pencarian Respons Mentah, Zona Waktu WIB, & Status Gagal Kirim Ulang Email

* **Priority:** P2 (MEDIUM)
* **Location:** `app/pages/admin/index.vue`, `app/pages/admin/pengaturan.vue`, `app/pages/admin/kegiatan/[id]/formulir.vue`, `app/components/admin/SubNavKegiatan.vue`, `app/pages/admin/kegiatan/[id]/respons.vue`, `shared/utils/forms/search.ts`, `app/components/admin/FormLogin.vue`, `app/pages/admin/akun.vue`, `app/components/admin/tiket/ManajemenTiket.vue`, `app/components/admin/tiket/PindaiTiket.vue`, `server/utils/tickets/resend-email.ts`
* **Severity:** Medium (RBAC UX Consistency, Timezone Correctness, & Search Accuracy)
* **Status:** Resolved (Production Ready)
* **Root Cause:**
  1. Peran `Editor` masih dapat mengakses `/admin/pengaturan` & `/admin/kegiatan/[id]/formulir`, melihat pintasan **Pengaturan Situs**, tombol **CSV/Hapus respons** di `respons.vue`, serta tombol **Kirim Ulang Email** di `ManajemenTiket.vue`, yang baru gagal dengan HTTP 403/404 ketika dijalankan.
  2. Tautan pintasan **Tambah Dokumentasi**, **Tulis Berita**, dan **Buat Pengumuman** di `app/pages/admin/index.vue` mengarah ke halaman daftar alih-alih halaman `/baru`.
  3. Teks bantuan pada `FormLogin.vue` dan `akun.vue` masih menyebut "hanya Super Admin" setelah penyetaraan peran `Admin` dan `Super Admin`.
  4. Pencarian respons di `respons.vue` memakai `JSON.stringify(item.answers)` yang ikut mencocokkan ID internal pertanyaan JSON (`qnama00001`, `repName`, dll.).
  5. Pemformat jam lokal `toLocaleTimeString` pada `ManajemenTiket.vue` dan `PindaiTiket.vue` tidak menetapkan `timeZone: TIMEZONE` (`Asia/Jakarta`), dan gagal kirim ulang email pada `resend-email.post.ts` tidak memperbarui `email_status = 'failed'`.
* **Solution:**
  1. Memasang `requireSuperAdmin: true` (mengizinkan `admin` & `super_admin`, memblokir `editor`) pada `pengaturan.vue` & `formulir.vue`, menyembunyikan tab `Formulir` (`SubNavKegiatan.vue`), pintasan sensitif (`admin/index.vue`), tombol CSV/Hapus respons (`respons.vue`), dan tombol kirim ulang email (`ManajemenTiket.vue`) bagi peran `Editor`.
  2. Mengarahkan pintasan dashboard langsung ke `/admin/galeri/baru`, `/admin/berita/baru`, dan `/admin/pengumuman/baru`, serta memperbarui teks bantuan `FormLogin.vue` dan `akun.vue`.
  3. Membuat helper murni `extractResponseSearchText` (`shared/utils/forms/search.ts`) agar pencarian respons hanya memeriksa nilai jawaban, email, anggota kolektif, dan nama berkas.
  4. Menambahkan `timeZone: TIMEZONE` di `ManajemenTiket.vue` dan `PindaiTiket.vue`, serta mengekstrak `server/utils/tickets/resend-email.ts` yang memperbarui `email_status` (`sent`/`failed`) dan menyinkronkan tampilan badge di UI secara langsung.
* **Target Deadline:** Selesai (2026-12-26)
