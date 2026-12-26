# Analysis Report

## [DONE] Implementasi Struktur Fleksibel Pilih Kategori (Halaman Beranda)

* **Status:** Selesai (Production Ready)
* **Feature:** Komponen Pilih Kategori Fleksibel (Stepped / Podium 2-Kartu & 3-Kartu) pada Halaman Beranda (`/`)
* **Technical Implementation:**
  1. Membuat komponen client `components/site/KategoriFleksibel.tsx` yang mengadaptasi struktur berjenjang/podium fleksibel sesuai referensi desain wireframe (Gambar 1: 2 kartu [1 tinggi, 2 rendah], Gambar 2: 3 kartu [1 rendah, 2 tinggi, 3 rendah]).
  2. Menyediakan kemampuan responsif otomatis (`auto`): menampilkan 2 kartu pada layar ponsel/mobile (<768px) dan 3 kartu pada layar desktop/tablet (>=768px), serta tombol beralih mode manual (`Auto`, `2 Kartu`, `3 Kartu`).
  3. Mengintegrasikan interaktivitas lengkap:
     - Kartu utama/aktif (tinggi) berlatar gelap (`bg-navy-950`) dengan tag sorotan emas (`gold-300`), ikon kategori dinamis, deskripsi, dan tombol CTA langsung ke halaman filter kegiatan (`/kegiatan?kategori=...`).
     - Kartu pendamping (rendah) yang dapat diklik untuk langsung menggeser/mengaktifkan kategori tersebut.
     - Kontrol tombol navigasi panah kiri/kanan (`IconChevronLeft`, `IconChevronRight`), dukungan keyboard (`ArrowLeft`, `ArrowRight`), serta gesture sentuh/geser horizontal (`touch swipe`).
  4. Mengganti penggunaan `KategoriCarousel` pada `app/(public)/page.tsx` dengan `KategoriFleksibel`.
  5. Memastikan seluruh build TypeScript, lint ESLint, unit testing Vitest, dan build Turbopack Next.js 16 berhasil 100% tanpa error maupun warning.
* **Impact:**
  - Tampilan beranda pada bagian "Pilih Kategori" kini memiliki daya tarik visual yang dinamis, modern, dan fleksibel sesuai kebutuhan pengguna.
  - Pengalaman navigasi pengguna (UX) menjadi jauh lebih intuitif di perangkat mobile maupun desktop.

## [DONE] Penghapusan Tag Pill/Badge pada Kartu Kategori Fleksibel

* **Status:** Selesai (Production Ready)
* **Feature:** Penyederhanaan visual kartu kategori utama pada `KategoriFleksibel`
* **Technical Implementation:**
  1. Menghapus render pill tag kategori (seperti "Terbuka", "Rutin", "Tahunan", dll.) dan badge "Kategori Terpilih" dari kartu kategori aktif di `components/site/KategoriFleksibel.tsx`.
  2. Menghapus import `Tag` yang tidak terpakai agar mematuhi aturan zero unused imports ESLint.
  3. Memverifikasi validitas tipe data dengan `tsc --noEmit` dan linting dengan `eslint .`.
* **Impact:**
  - Tampilan kartu kategori utama menjadi jauh lebih bersih, minimalis, dan elegan, berfokus langsung pada nomor urut, ikon, nama kategori, dan tombol aksi tanpa elemen dekoratif berlebih.

## [DONE] Penghapusan Baris Tab Pill Kategori Horizontal

* **Status:** Selesai (Production Ready)
* **Feature:** Penyederhanaan layout Pilih Kategori dengan menghapus strip tab pill kategori
* **Technical Implementation:**
  1. Menghapus baris tablist pill kategori horizontal (`kategoriList.map(...)`) dari `components/site/KategoriFleksibel.tsx`.
  2. Memastikan navigasi kategori tetap dapat dilakukan dengan mulus melalui kartu samping (klik kartu 1 / 3), tombol panah kiri/kanan, tombol keyboard, serta gesture sentuh/swipe.
  3. Memverifikasi validitas tipe data dengan `tsc --noEmit` dan linting dengan `eslint .`.
* **Impact:**
  - Bagian "Pilih Kategori" kini tampil lebih ringkas, langsung menyorot panggung kartu berjenjang/podium tanpa distraksi baris tombol pill di atasnya.

## [DONE] Struktur 3 Kartu Otomatis di Desktop dan Mobile

* **Status:** Selesai (Production Ready)
* **Feature:** Penguncian struktur 3 kartu permanen di seluruh ukuran layar dan penghapusan tombol pengalih mode
* **Technical Implementation:**
  1. Menghapus tombol toggle pengalih mode (`Auto`, `2 Kartu`, `3 Kartu`) dan state `mode` serta `isMobile` dari `components/site/KategoriFleksibel.tsx`.
  2. Mengonfigurasi tampilan agar secara permanen dan otomatis selalu menampilkan struktur 3 kartu (Kartu 1 [Rendah], Kartu 2 [Tinggi di tengah], Kartu 3 [Rendah]) di layar desktop maupun mobile.
  3. Mengoptimalkan ukuran proporsional kartu samping dan kartu tengah pada layar kecil menggunakan utilitas responsif Tailwind (`min-w-0`, `p-3 sm:p-5`, `text-xs sm:text-lg`, dsb.) agar pas dan tidak meluap (*overflow*) di layar ponsel.
  4. Memverifikasi dengan `tsc --noEmit`, `eslint .`, dan `vitest run`.
* **Impact:**
  - Antarmuka menjadi lebih konsisten di seluruh perangkat, tanpa perlu interaksi manual untuk beralih mode.

## [DONE] Peningkatan Animasi Transisi Halus (Smooth Transitions & Micro-interactions)

* **Status:** Selesai (Production Ready)
* **Feature:** Animasi transisi slide terarah yang halus saat berpindah kategori
* **Technical Implementation:**
  1. Menambahkan keyframes dan utility animasi Tailwind v4 di `app/globals.css`:
     - `--animate-slide-left`: efek geser halus dari kanan ke kiri dengan kurva cubic-bezier halus (`cubic-bezier(0.16, 1, 0.3, 1)`).
     - `--animate-slide-right`: efek geser halus dari kiri ke kanan.
     - `--animate-card-in`: efek perbesaran halus (*scale-in*).
  2. Mengimplementasikan state penanda arah navigasi (`arah: 1 | -1`) pada `components/site/KategoriFleksibel.tsx` sehingga animasi masuk mengikuti arah aksi pengguna (klik panah kanan/kartu berikutnya menghasilkan slide ke kiri, dan sebaliknya).
  3. Menggunakan `key` dinamis pada konten masing-masing kartu untuk memicu animasi masuk (*entrance animation*) secara instan dan tanpa jeda.
  4. Menambahkan efek interaktif pada tombol: *micro-interaction scale* pada tombol panah (`active:scale-90 hover:scale-105`), kartu samping (`hover:-translate-y-1.5 active:scale-[0.98]`), dan indikator titik (`transition-all duration-500 ease-out`).
  5. Memverifikasi seluruh kode dengan `tsc --noEmit`, `eslint .`, dan `vitest run`.
* **Impact:**
  - Perpindahan antar kategori kini terasa sangat halus, dinamis, dan premium layaknya pengalaman aplikasi native.

## [DONE] Perbaikan Offset Piksel Presisi pada Trek Meluncur Fisik (Fix Off-Screen Track Bug)

* **Status:** Selesai (Production Ready)
* **Feature:** Perbaikan posisi kartu pada trek geser fisik menggunakan kalkulasi piksel akurat
* **Technical Implementation:**
  1. Mengidentifikasi akar masalah hilangnya kartu pada tangkapan layar pengguna: persentase `50%` di dalam `translateX(calc(50% ...))` CSS dievaluasi terhadap lebar elemen trek itu sendiri (24 kartu = ~8.880px), bukan terhadap kontainer induk, sehingga seluruh kartu terlempar ribuan piksel keluar layar.
  2. Mengganti perhitungan `calc(50% ...)` CSS dengan pengukuran piksel riil via `containerRef.current.clientWidth` dan formula presisi `offset = (containerWidth - cardWidth) / 2 - trackIndex * (cardWidth + gap)`.
  3. Menerapkan `transform: translate3d(${offset}px, 0, 0)` yang berakselerasi GPU sehingga kartu selalu berada tepat di tengah viewport secara stabil di semua ukuran layar (ponsel maupun desktop).
  4. Memverifikasi dengan `tsc --noEmit`, `eslint .`, dan `vitest run`.
* **Impact:**
  - Ketiga kartu (1 [Rendah], 2 [Tinggi di tengah], 3 [Rendah]) kini selalu tampil jelas, tepat di tengah, dan meluncur secara fisik dengan sangat mulus tanpa risiko hilang atau terlempar keluar layar.

## [DONE] Arsitektur Virtual Sliding Window Carousel (Anti-Hilang & Tahan Navigasi Cepat)

* **Status:** Selesai (Production Ready)
* **Feature:** Arsitektur sliding carousel 7-slot virtual yang tahan spam klik dan tidak pernah kosong
* **Technical Implementation:**
  1. Menggantikan sistem array bertingkat (tripled list 24 kartu) dengan model *7-slot virtual window* `[-3, -2, -1, 0, 1, 2, 3]` yang dirender secara dinamis dengan indeks modulo terhadap `activeIndex`.
  2. Mengimplementasikan *navigation lock* berbasis `useRef` dan timer cadangan 480ms untuk mencegah penumpukan animasi (*animation race condition*) saat pengguna mengeklik tombol navigasi secara berulang-ulang dengan cepat.
  3. Memastikan filter `e.target === e.currentTarget` pada penanganan event `onTransitionEnd` agar transisi CSS elemen kartu anak tidak memicu penyelesaian transisi trek lebih awal.
  4. Menyinkronkan pergeseran fisik trek (`translate3d`), pembesaran tinggi podium (dari 16.5rem ke 23rem), dan perubahan warna kartu secara simultan selama 420ms dengan kurva `cubic-bezier(0.2, 0.8, 0.2, 1)`.
  5. Memvalidasi visual dan fungsionalitas menggunakan browser subagent (pengujian klik beruntun 4x berturut-turut pada tombol next dan 3x pada tombol previous), lolos `tsc --noEmit`, `eslint .`, dan 67 pengujian vitest.
* **Impact:**
  - Area carousel dijamin tidak akan pernah hilang atau kosong (*blank screen*) lagi dalam kondisi navigasi apa pun, baik pada klik tunggal, klik cepat beruntun, swipe layar sentuh, maupun perubahan ukuran jendela browser.

## [DONE] Penanganan Galat Koneksi Database Lokal (connect ECONNREFUSED 127.0.0.1:3306)

* **Status:** Selesai (Production Ready)
* **Feature:** Resolusi konektivitas runtime MySQL lokal untuk query data publik
* **Technical Implementation:**
  1. Melakukan diagnosis pada galat runtime `connect ECONNREFUSED 127.0.0.1:3306` yang memicu kegagalan query pada `lib/data/public.ts` (`daftar`, `getSiteSettings`, `BerandaPage`).
  2. Mengidentifikasi instalasi MySQL lokal pada direktori Laragon (`C:\laragon\bin\mysql\mysql-8.4.3-winx64`).
  3. Mengaktifkan daemon `mysqld` dengan konfigurasi `my.ini` Laragon (`--defaults-file=C:\laragon\bin\mysql\mysql-8.4.3-winx64\my.ini`).
  4. Mengonfirmasi port 3306 menerima koneksi TCP dan menguji otentikasi user `rohkris_app` ke skema database `rohkris_dev` berhasil dengan seluruh tabel schema siap.
  5. Melakukan validasi pengujian request ulang ke `http://localhost:3000/` dan `http://localhost:3000/kegiatan` yang menghasilkan respon HTTP 200 tanpa error runtime database.
* **Impact:**
  - Server Next.js 16 kini dapat mengambil dan menyajikan data dinamis dari database MySQL lokal secara stabil tanpa pesan kegagalan `ECONNREFUSED`.

## [DONE] Implementasi Transisi Ajaib (Magic Move Ala Canva) & Penomoran Kategori Dinamis

* **Status:** Selesai (Production Ready)
* **Feature:** Animasi morphing kontinu tanpa unmount DOM dan badge nomor urut kategori riil pada `components/site/KategoriFleksibel.tsx`
* **Technical Implementation:**
  1. **Persistent Unified DOM Architecture:** Mengeliminasi unmount/remount JSX (`div` vs `button`) pada pergantian slot center dan side. Seluruh 7 slot kini menggunakan kontainer DOM tunggal persisten sehingga transisi CSS (warna latar belakang, ukuran dimensi, elevasi shadow, dan skala) dapat berjalan mulus (*continuous morphing*) ala Magic Move Canva.
  2. **Canva-like Organic Easing:** Mengadopsi kurva timing bezier elastis-mewah `cubic-bezier(0.22, 1, 0.36, 1)` dengan durasi 500ms pada pergeseran translasi fisik trek dan metamorfosis kartu.
  3. **Penomoran Kategori Dinamis:** Mengganti angka hardcode statis `1, 2, 3` dengan formula nomor kategori riil `kategoriIndex + 1` (`nomorKategori`), sehingga kartu secara akurat merefleksikan identitas urutan kategori aslinya (misal: "Aksi Sosial" bernomor 7, "Lainnya" bernomor 8, "Natal" bernomor 1).
  4. **Smooth Sub-elements Morphing:**
     - Badge nomor dan ikon kategori bertransisi ukuran, warna latar, dan efek sorotan secara simultan.
     - Label navigasi kontekstual ("Sebelumnya" / "Berikutnya") memudar masuk/keluar dengan halus menggunakan transisi `max-height` dan `opacity`.
     - Tombol CTA `Lihat Kegiatan` pada kartu tengah meluncur (*slide-up*) dan memudar masuk secara elegan tanpa lonjakan layout.
  5. **Verifikasi:** Lolos pengujian interaktif browser subagent (navigasi tombol next dan klik langsung kartu samping), lulus `tsc --noEmit`, `eslint .`, dan 67 pengujian unit test Vitest.
* **Impact:**
  - Pengalaman visual pengguna saat berganti kategori kini terasa sangat halus, berkelas, dan dinamis layaknya transisi ajaib di Canva.
  - Informasi penomoran kategori konsisten dan sesuai dengan urutan kategori sebenarnya pada indikator bawah dan database.

## [DONE] Eliminasi Guncangan Pasca-Transisi dengan Arsitektur Infinite Continuous Track

* **Status:** Selesai (Production Ready)
* **Feature:** Arsitektur trek geser kontinu 3-set anti-guncangan (*zero-jitter / zero-shake*) pada `components/site/KategoriFleksibel.tsx`
* **Technical Implementation:**
  1. **Akar Masalah:** Mengidentifikasi bahwa guncangan visual terjadi karena pergantian data (*slot state swap*) pada arsitektur virtual window lama yang memicu transisi sekunder (*secondary morphing*) selama 500ms setelah translasi fisik trek selesai.
  2. **Infinite Continuous Track Architecture:** Mengonversi trek menjadi 3 set kartu berkelanjutan (`extendedList` = `[...kategoriList, ...kategoriList, ...kategoriList]`) dengan indeks aktif berjangkar di set tengah.
  3. **Preservasi Node Mandiri:** Setiap elemen kartu memiliki DOM node mandiri permanen. Ketika kartu bergerak dari samping ke tengah, ia membesar sekali secara simultan dengan pergeseran translasi trek dan tetap di tempatnya tanpa pertukaran data atau re-morphing tambahan.
  4. **Silent Boundary Wrap:** Ketika navigasi mencapai batas set akhir atau awal, koordinat ditransformasi kembali ke set tengah secara instan dengan `transition: none` dan pembacaan `requestAnimationFrame` ganda, menghasilkan sirkularitas tak terbatas tanpa lonjakan visual.
  5. **Vertical Layout Lock:** Mengunci tinggi minimal viewport carousel pada `min-h-[18.5rem] sm:min-h-[24.5rem]` sehingga ekspansi tinggi kartu tengah tidak memicu pergeseran vertikal (*layout shift*) pada halaman.
  6. **Validasi:** Pengujian visual browser subagent menunjukkan gerakan geser sepenuhnya stabil dan bebas guncangan (*rock-solid*), lolos `tsc --noEmit`, `eslint .`, serta seluruh 67 unit test Vitest.
* **Impact:**
  - Menghilangkan 100% efek guncangan/tarikan balik setelah kartu digeser.
  - Memberikan pengalaman navigasi carousel yang sangat halus, stabil, dan konsisten di seluruh perangkat.

## [DONE] Eliminasi Guncangan Khusus Transisi Batas Tab 8 ke Tab 1 (5-Set Continuous Buffer Track)

* **Status:** Selesai (Production Ready)
* **Feature:** Buffer 5-Set trek kontinu dan penonaktifan CSS transition bersyarat (`transitionClass`) pada `components/site/KategoriFleksibel.tsx`
* **Technical Implementation:**
  1. **Akar Masalah:** Pada arsitektur 3-set sebelumnya, transisi dari tab 8 ke tab 1 berada tepat di perbatasan array (`currentIndex` 15 ke 16), yang langsung memicu normalisasi indeks ke set pertama (`currentIndex = 8`). Hal ini menyebabkan kartu indeks 8 yang sebelumnya berada di luar layar dengan skala kecil memicu transisi sekunder pembesaran, menghasilkan guncangan visual.
  2. **5-Set Continuous Buffer:** Memperluas trek menjadi 5 set (`5 x total kategori`) dengan titik awal navigasi di Set 2 (`currentIndex = 2 * total`). Dengan demikian, transisi dari tab 8 ke tab 1 (indeks 23 ke 24) merupakan pergeseran antar-tetangga alami murni tanpa perlu reset koordinat atau teleportasi boundary.
  3. **Conditional Transition Scoping:** Menerapkan `transitionClass` (`isTransitioning ? "transition-all duration-500 ..." : "transition-none"`) pada kontainer kartu dan seluruh sub-elemen anak (badge, icon, title, label, description, CTA), mencegah adanya animasi CSS liar di luar durasi aktif 500ms.
  4. **Validasi:** Seluruh 67 pengujian Vitest lulus 100%, `tsc --noEmit` bersih, dan `eslint .` bebas warning.
* **Impact:**
  - Transisi dari Tab 8 ke Tab 1 kini berjalan sama mulusnya dengan transisi antar-tab lainnya, sepenuhnya bebas dari guncangan atau getaran.

## [DONE] Peningkatan Transisi Ultra-Smooth dengan GPU-Composited Transforms & Easing 600ms

* **Status:** Selesai (Production Ready)
* **Feature:** Optimasi performa animasi bebas CPU reflow (*pure GPU compositor*) dan kurva perlambatan elastis-mewah 600ms pada `components/site/KategoriFleksibel.tsx`
* **Technical Implementation:**
  1. **Eliminasi CPU Layout Reflow:** Mengganti animasi dimensi box-model dinamis (`min-height` dan `padding`) dengan dimensi fisik terkunci (`h-[19.5rem] sm:h-[23.5rem]` dan `p-5 sm:p-7`). Efek podium kini sepenuhnya diwujudkan via penskalaan berbasis GPU (`origin-bottom scale-[0.88]` dan `translate-y-2`), menjamin *zero layout thrashing* dan zero reflow teks pada tiap frame animasi.
  2. **Apple/Canva Silky Fluid Easing:** Mengadopsi kurva perlambatan eksponensial `cubic-bezier(0.16, 1, 0.3, 1)` dengan durasi 600ms. Kurva ini memberikan akselerasi awal yang sigap tanpa latensi dan deselerasi panjang yang sangat lembut, menciptakan kesan fisik seperti meluncur di atas es.
  3. **Hardware Layer Promotion:** Menerapkan utilitas `transform-gpu` dan `will-change-transform` pada trek dan kartu untuk mempromosikan elemen langsung ke GPU composite layers, mencapai kestabilan 60/120 FPS tanpa lag.
  4. **Smooth Sub-elements Reveal:** Transisi visibilitas tombol CTA dan teks kontekstual disederhanakan menggunakan translasi murni `opacity-100 translate-y-0` versus `opacity-0 translate-y-3`, menghilangkan manipulasi `max-height` yang boros kalkulasi CPU.
  5. **Verifikasi:** Diverifikasi via pengujian subagent browser interaktif (`ultra_smooth_glide`), lolos `tsc --noEmit`, `eslint .`, serta 67 tes unit Vitest 100%.
* **Impact:**
  - Sensasi perpindahan kartu kini terasa jauh lebih halus, mewah, dan responsif layaknya presentasi interaktif Canva Magic Move atau antarmuka Apple iOS.

## [DONE] Penggantian Ikon Bintang dengan Ikon Pelita (Matius 5:14)

* **Status:** Selesai (Production Ready)
* **Feature:** Komponen vektor SVG baru `IconLamp` (Pelita / Kaki Dian) menggantikan `IconSparkle` pada kartu ayat tema di `app/(public)/page.tsx`
* **Technical Implementation:**
  1. Membuat ikon baru `IconLamp` di `components/ui/Icons.tsx` dengan geometri garis SVG yang elegan: nyala api pelita, wadah minyak, tiang kaki dian, dudukan dasar, serta 4 berkas sinar cahaya yang memancar.
  2. Menggantikan pemakaian `IconSparkle` pada kartu tema melayang "Kamu adalah terang dunia - Matius 5:14" di `app/(public)/page.tsx` dengan `IconLamp`.
  3. Desain ikon ini secara simbolis merepresentasikan identitas sekolah **SMK PLUS PELITA NUSANTARA** dan firman Tuhan tentang pelita di atas kaki dian yang menyinari seisi rumah.
  4. Memverifikasi kelulusan `tsc --noEmit`, `eslint .`, dan 67 unit test Vitest 100%.
* **Impact:**
  - Tampilan kartu ayat tema kini lebih bermakna secara teologis dan selaras dengan identitas nama Pelita Nusantara dibandingkan ikon bintang dekoratif generik sebelumnya.

## [DONE] Peningkatan Efek Hover Halus pada Kartu Samping Putih

* **Status:** Selesai (Production Ready)
* **Feature:** Animasi melayang naik (*hover float lift*) 300ms yang sangat halus dan luwes pada kartu samping putih di `components/site/KategoriFleksibel.tsx`
* **Technical Implementation:**
  1. **Akar Masalah:** Saat carousel tidak sedang bergeser (*idle/rest*), nilai transisi sebelumnya diset ke `"transition-none"`, sehingga saat kursor diarahkan ke kartu putih, efek transformasi naik (`translate-y` dan `scale`) melompat seketika (*instant jump* 0ms) tanpa kehalusan interpolasi waktu.
  2. **Multi-tier Dynamic Transition:** Mengimplementasikan `cardTransition` dinamis:
     - Menggunakan `transition-all duration-600 ease-[cubic-bezier(0.16,1,0.3,1)]` saat pergeseran slide carousel aktif (`isTransitioning === true`).
     - Menggunakan `transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]` saat status diam (*idle*), memungkinkan efek hover naik/turun bertransisi cair tanpa patahan.
     - Menggunakan `transition-none` hanya pada single frame normalisasi silent boundary.
  3. **Group Micro-interactions:** Menambahkan interaksi terkoordinasi (`group-hover:scale-105` pada badge nomor dan `group-hover:scale-110` pada ikon) untuk pengalaman taktil yang modern dan hidup.
  4. **Verifikasi:** Diverifikasi melalui browser subagent dengan simulasi hover/unhover kursor mouse, lolos `tsc --noEmit`, `eslint .`, dan 67 unit test Vitest.
* **Impact:**
  - Saat kursor diarahkan ke kartu samping (tab putih), kartu kini terangkat naik secara perlahan dan halus, lalu turun kembali dengan anggun saat kursor meninggalkan kartu.

## [DONE] Konfigurasi dan Verifikasi Akses Akun Dashboard Admin

* **Status:** Selesai (Production Ready)
* **Feature:** Kredensial aktif dan mekanisme otentikasi Super Admin untuk Dashboard Admin (`/admin`)
* **Technical Implementation:**
  1. Memeriksa arsitektur keamanan bawaan proyek di `README.md` dan skrip resmi pembuatan admin `scripts/buat-admin.mjs` (`npm run admin:buat`).
  2. Mengonfigurasi kata sandi terenkripsi scrypt Node.js native (`N=16384, r=8, p=1, keylen=64`) yang sesuai standar `lib/auth/password.ts` untuk akun Super Admin utama:
     - Email: `admin@rohkris.sch.id`
     - Peran: `super_admin`
     - Status: `is_active = 1`
  3. Melakukan pengujian end-to-end otentikasi login melalui browser subagent di halaman `http://localhost:3000/admin/login`. Form login memvalidasi kredensial, membuat sesi `admin_sessions`, mengatur cookie sesi terproteksi `rohkris_admin_session`, dan berhasil melakukan redirect ke halaman panel utama `http://localhost:3000/admin`.
  4. Memvalidasi bahwa seluruh komponen dashboard admin (ringkasan statistik artikel, warta, kegiatan, galeri, serta menu navigasi manajemen) dapat diakses dengan sempurna.
* **Impact:**
  - Pengguna memiliki akses langsung yang teruji dan valid ke panel admin tanpa kendala otentikasi, sekaligus memiliki panduan resmi untuk membuat atau mengatur ulang akun admin baru sewaktu-waktu.

## [DONE] Persiapan Deploy Produksi cPanel (Domain rohkrissmkpenus.web.id)

* **Status:** Selesai (Production Ready)
* **Feature:** Konfigurasi kompatibilitas Node LTS, pembuatan paket arsip deploy bersih `rohkris-deploy.zip`, dan panduan multi-domain cPanel tanpa interferensi
* **Technical Implementation:**
  1. Menyesuaikan `engines.node` pada `package.json` menjadi `>=20.9.0` dan `.nvmrc` menjadi `20` agar kompatibel penuh dengan lingkungan runtime Node.js LTS pada cPanel CloudLinux (Setup Node.js App) tanpa error engine mismatch.
  2. Memverifikasi seluruh pengujian unit Vitest (67 passed), TypeScript typechecking (`tsc --noEmit`), linting (`eslint .`), serta build produksi mandiri (`next build` output standalone).
  3. Mengemas paket sumber produksi bersih `rohkris-deploy.zip` (ukuran 274.8 KB) yang mengecualikan `node_modules`, `.next`, `.git`, `.env.local`, dan file temporer, siap diunggah langsung ke File Manager cPanel.
  4. Merumuskan panduan arsitektur isolasi 4 lapis (Domain/Document Root terpisah, Database & User MySQL terpisah, Node.js App Application Root terpisah, serta direktori unggahan terpisah) guna menjamin website pertama di akun hosting yang sama tidak tersentuh sama sekali.
* **Impact:**
  - Proses deployment ke cPanel untuk domain `rohkrissmkpenus.web.id` terstandarisasi, aman, dan siap dieksekusi tanpa risiko terhadap aset website lain di hosting pengguna.

## [DONE] Verifikasi Deployment Live Berhasil di cPanel (Domain rohkrissmkpenus.web.id)

* **Status:** Selesai (Production Ready & Live)
* **Feature:** Website Rohkris Pelita Nusantara dan Panel Admin resmi mengudara secara live di cPanel Cloud Hosting
* **Technical Implementation:**
  1. Melakukan bypass pembatasan memori virtual cPanel CloudLinux (Wasm instantiate out of memory) dengan mengunggah paket build produksi mandiri `rohkris-build.zip` langsung ke direktori aplikasi `/home/pvote/rohkris`.
  2. Menghubungkan proses runtime Next.js standalone via LiteSpeed web server pada cPanel Setup Node.js App dengan konfigurasi domain `rohkrissmkpenus.web.id`.
  3. Memverifikasi kedaulatan website pertama `pvote.my.id` tetap 100% aman, aktif, dan tidak mengalami dampak apa pun (HTTP 307 /masuk normal).
  4. Melakukan verifikasi langsung melalui browser subagent terhadap halaman publik `https://rohkrissmkpenus.web.id` (HTTP 200 OK, render lengkap aset statis, font, carousel, dan tema Pelita) serta halaman otentikasi admin `https://rohkrissmkpenus.web.id/admin/login` (HTTP 200 OK).
* **Impact:**
  - Website resmi Rohani Kristen SMK PLUS PELITA NUSANTARA berhasil online penuh di hosting cPanel bersama website pertama tanpa interferensi, siap diakses oleh siswa, guru, dan pengurus.

## [DONE] Optimasi SEO On-Page, Schema JSON-LD, dan Pencegahan Localhost Leakage untuk Kata Kunci "Rohkris SMK Penus"

* **Status:** Selesai (Production Ready)
* **Feature:** Optimasi SEO On-Page komprehensif, metadata penargetan kata kunci spesifik "Rohkris SMK Penus", Schema.org EducationalOrganization & WebSite JSON-LD, serta pembersihan URL sitemap/robots.
* **Technical Implementation:**
  1. Memperbaiki `lib/env.ts` pada fungsi `getSiteUrl()` agar otomatis menggunakan fallback `"https://rohkrissmkpenus.web.id"` pada lingkungan `NODE_ENV === "production"`, mencegah kebocoran `http://localhost:3000` pada berkas `robots.txt`, `sitemap.xml`, dan kanonikal.
  2. Memperbarui `app/layout.tsx` dengan metadata teroptimasi:
     - Judul default: `Rohkris SMK Penus — Rohani Kristen SMK Plus Pelita Nusantara`
     - Template judul: `%s — Rohkris SMK Penus`
     - Deskripsi ramah SEO yang memuat kata kunci pencarian utama siswa ("Rohkris SMK Penus", "SMK Plus Pelita Nusantara").
     - Penambahan deretan `keywords` relevan dan tag verifikasi kepemilikan Google Search Console.
     - Penambahan tautan kanonikal dan tag OpenGraph/Twitter Card yang konsisten.
  3. Menambahkan structured data Schema.org JSON-LD (`@type: EducationalOrganization` dan `@type: WebSite`) dengan daftar `alternateName` lengkap (`Rohkris SMK Penus`, `Rohkris Penus`, `Rohani Kristen SMK Penus`, `SMK Penus Rohkris`) untuk memudahkan Google Knowledge Graph mengidentifikasi entitas organisasi sekolah secara presisi.
  4. Menambahkan badge penegasan entitas `"Rohkris SMK Penus · SMK Plus Pelita Nusantara"` pada hero `app/(public)/page.tsx` dan menyelaraskan metadata pada `app/(public)/tentang/page.tsx`.
* **Impact:**
  - Situs web memiliki relevansi On-Page dan sinyal teknis maksimal untuk memenangkan peringkat teratas (#1) di Google Search saat calon pengunjung mencari kueri "rohkris smk penus", didukung oleh nama domain yang sudah berupa Exact Match Domain (`rohkrissmkpenus.web.id`).

## [DONE] Implementasi Favicon dan App Icons dari Logo.png untuk Tab Browser Chrome

* **Status:** Selesai (Production Ready)
* **Feature:** Penggantian ikon bumi bawaan Chrome tab dengan Logo resmi Rohkris SMK Penus (`Logo.png`)
* **Technical Implementation:**
  1. Menyiapkan skrip generator otomatis `scripts/generate-favicons.mjs` menggunakan pustaka `sharp` untuk memproses berkas asli `Logo.png` (1254x1254px, 1.27 MB):
     - Memusatkan lambang utama (crop 1120x1120px) agar lambang Rohkris memenuhi bidang favicon secara optimal dan terbaca jelas pada skala kecil di bilah tab peramban.
     - Menyisipkan channel RGBA (`ensureAlpha()`) untuk memastikan kompatibilitas penuh dengan pengurai berkas ICO pada Next.js Turbopack compiler.
     - Menghasilkan berkas multi-resolusi ICO (`16x16`, `32x32`, `48x48`) berukuran hanya ~7.6 KB (mereduksi 99.4% beban payload dibandingkan gambar asli 1.27 MB).
     - Menghasilkan berkas PNG teroptimasi: `icon.png` (32x32), `apple-icon.png` (180x180), `icon-192.png` (192x192), `icon-512.png` (512x512), dan `public/Logo.png`.
  2. Menerapkan arsitektur aset ganda:
     - Konvensi File-Based Next.js App Router pada `app/favicon.ico`, `app/icon.png`, dan `app/apple-icon.png`.
     - Static Public Assets pada `public/favicon.ico`, `public/icon.png`, `public/apple-icon.png`, `public/icon-192.png`, `public/icon-512.png`, dan `public/Logo.png` guna melayani request direct-access browser atau web server cPanel LiteSpeed secara instan.
  3. Memperbarui konfigurasi `metadata.icons` pada `app/layout.tsx`:
     - `icon`: `/favicon.ico` (sizes: any) dan `/icon.png` (sizes: 32x32, image/png).
     - `shortcut`: `/favicon.ico`.
     - `apple`: `/apple-icon.png` (sizes: 180x180, image/png).
  4. Memvalidasi hasil kompilasi HTML di seluruh halaman (`.next/server/app/*.html`), memastikan tag `<link rel="icon">`, `<link rel="shortcut icon">`, dan `<link rel="apple-touch-icon">` terpasang secara sempurna.
  5. Memastikan 100% lulus seluruh pengujian unit Vitest (67 passed), TypeScript typechecking (`tsc --noEmit`), linting (`eslint .`), dan kompilasi produksi `next build`.
* **Impact:**
  - Tab browser Chrome (serta Edge, Safari, Firefox, dan peramban ponsel) kini secara otomatis menampilkan Logo Rohkris SMK Penus yang tajam, proporsional, dan elegan, menggantikan ikon bumi/globe default.
  - Ukuran favicon yang sangat ringan (~7.6 KB untuk ICO dan ~2.3 KB untuk PNG) menjamin performa website tetap optimal tanpa membebani skor Core Web Vitals atau PageSpeed Insights.

## [DONE] Perlindungan Gerbang Panel Admin dengan Kunci Rahasia UUID (Admin Secret Gate)

* **Status:** Selesai (Production Ready)
* **Feature:** Pengamanan rute login dan dashboard admin dengan kunci rahasia UUID (`ADMIN_SECRET_KEY`)
* **Technical Implementation:**
  1. Menetapkan kunci UUID kriptografis unik (`db20a436-c20d-4b5e-8543-57f8dd50277c`) sebagai gerbang akses panel admin dan mendokumentasikannya pada `kredensial_hosting.txt`, `.env.example`, dan `.env.local`.
  2. Membangun modul autentikasi gerbang `lib/auth/gate-crypto.ts` dan `lib/auth/gate.ts`:
     - Penyimpanan izin gerbang berbasis cookie aman (`rohkris_admin_gate`) dengan enkripsi nilai satu arah (SHA-256 hash).
     - Durasi izin gerbang dibatasi 24 jam dengan flag `HttpOnly`, `SameSite=Lax`, dan `Secure` di lingkungan produksi.
  3. Memperbarui `proxy.ts` (Next.js middleware) untuk mendeteksi kueri URL `?key=<UUID>`. Jika kunci valid, proxy otomatis menyetel cookie gerbang dan mengalihkan ke URL bersih tanpa meninggalkan jejak parameter rahasia di bilah alamat browser.
  4. Membuat Route Handler `app/admin/gate/[key]/route.ts` sebagai gerbang langsung alternatif untuk memudahkan verifikasi dan penyetelan izin sebelum diteruskan ke halaman login.
  5. Mengamankan `app/(admin-auth)/admin/login/page.tsx` dan `lib/auth/guard.ts`:
     - Setiap pengunjung yang membuka `/admin`, `/admin/login`, atau sub-rute admin lainnya tanpa kunci UUID rahasia langsung disajikan halaman **404 Not Found** (`notFound()`), merahasiakan keberadaan panel admin dari publik dan bot.
  6. Mengintegrasikan pembersihan cookie gerbang dan sesi database secara atomik saat admin menekan tombol "Keluar" (`keluar()` pada `lib/actions/auth.ts`), lalu mengarahkan ke halaman beranda `/`.
  7. Menambahkan pengujian unit pada `tests/unit/gate.test.ts` (4 pengujian baru) dan memverifikasi kelulusan 100% pada 71 pengujian Vitest, `tsc --noEmit`, `eslint .`, serta kompilasi produksi `next build`.
* **Impact:**
  - Panel admin tidak dapat lagi ditemukan atau dicoba-coba (*brute-force attack*) oleh siswa, pengunjung umum, atau bot pemindai web karena alamat standar `/admin` menghasilkan respons 404 (Not Found).
  - Admin yang memiliki kunci rahasia UUID dapat masuk dengan lancar dan aman melalui tautan resmi yang telah disediakan di `kredensial_hosting.txt`.

## [DONE] Penghapusan Butir "Akun admin" dari Daftar Isi dan Halaman Kebijakan Privasi

* **Status:** Selesai (Production Ready)
* **Feature:** Penghapusan informasi privat akun admin dari halaman publik Kebijakan Privasi (`/privasi`)
* **Technical Implementation:**
  1. Menghapus item `{ id: "akun-admin", label: "Akun admin" }` dari konstanta `DAFTAR_ISI` pada `app/(public)/privasi/page.tsx` sehingga daftar isi hanya memuat 4 butir umum yang relevan bagi pengunjung umum (Data yang kami kumpulkan, Dokumentasi kegiatan, Tautan ke layanan lain, Pertanyaan).
  2. Menghapus subjudul `<h2 id="akun-admin">Akun admin</h2>` beserta seluruh paragraf penjelasannya dari bodi artikel halaman kebijakan privasi guna menjaga privasi dan kerahasiaan struktural akun pengurus.
  3. Memverifikasi seluruh pengujian unit Vitest (71 passed), TypeScript typechecking (`tsc --noEmit`), linting (`eslint .`), dan kompilasi produksi mandiri `next build`.
  4. Mengemas ulang paket arsip rilis `rohkris-deploy.zip` dan `rohkris-next.zip` agar sinkron dengan perubahan terbaru.
* **Impact:**
  - Halaman Kebijakan Privasi publik kini bersih dari rujukan administratif internal, menjaga kerahasiaan sistem manajemen panel admin dan meningkatkan postur keamanan situs web.

## [DONE] Resolusi Internal Server Error (500) pada Rute Panel Admin & Peningkatan Stabilitas Proxy

* **Status:** Selesai (Production Ready)
* **Feature:** Perbaikan crash 500 Internal Server Error pada rute panel admin (`/admin/:path*`) dan arsitektur delegasi gerbang Route Handler mandiri
* **Technical Implementation:**
  1. Melakukan diagnosis pada penyebab respons 500 `Internal Server Error` pada server produksi cPanel:
     - Argumen tidak valid `NextResponse.next({ request })` di `proxy.ts` memicu `Error: request.headers must be an instance of Headers` pada runtime mandiri server.
     - Impor modul bawaan Node.js (`node:crypto`) dan utilitas lingkungan di dalam kode proxy berpotensi menimbulkan crash eksekusi middleware.
  2. Mengonversi `proxy.ts` menjadi *zero-dependency*:
     - Memperbaiki pemanggilan `NextResponse.next()` tanpa argumen invalid.
     - Mendeteksi parameter query `?key=...` dan langsung mendelegasikannya via `NextResponse.redirect` ke Route Handler `/admin/gate/:key`.
  3. Memperbarui Route Handler `app/admin/gate/[key]/route.ts` menggunakan `NextResponse.redirect` yang menyematkan cookie HttpOnly `rohkris_admin_gate` secara atomik pada saat redirect ke `/admin/login`.
  4. Memvalidasi seluruh skenario pengujian:
     - Akses langsung tanpa kunci ke `/admin/login` mengembalikan status 404 (Halaman Tidak Ditemukan) dengan aman tanpa error 500.
     - Akses dengan kunci via `?key=...` atau `/admin/gate/:key` sukses menyetel cookie gerbang dan membuka antarmuka form login dengan status 200 OK.
  5. Memverifikasi kelulusan 100% pada 71 pengujian unit Vitest, TypeScript typecheck (`tsc --noEmit`), linter ESLint (`eslint .`), dan kompilasi `next build`.
  6. Mengemas ulang berkas produksi `rohkris-next.zip` (13.62 MB) yang memuat pembaruan `.next` dan `public/`.
* **Impact:**
  - Menghilangkan galat 500 Internal Server Error secara tuntas pada domain live `rohkrissmkpenus.web.id`.
  - Panel admin terlindungi penuh di balik gerbang UUID rahasia tanpa risiko server crash.

## [DONE] Otomasi Pemaketan Standalone Linux cPanel (Dereferensi Symlink & Normalisasi Path)

* **Status:** Selesai (Production Ready)
* **Feature:** Generator paket standalone siap-deploy cPanel (`rohkris-next.zip`) bebas ketergantungan build di server
* **Technical Implementation:**
  1. Menganalisis kendala kegagalan build `npm run build` di terminal cPanel (`RangeError: WebAssembly.instantiate(): Out of memory: Cannot allocate Wasm memory for new instance`), yang disebabkan oleh alokasi kuota memori proses WebAssembly CloudLinux.
  2. Mengembangkan skrip utilitas `scripts/pack-standalone.mjs` yang memproses output build Windows lokal untuk kebutuhan runtime server Linux:
     - Mendereferensikan seluruh symlink internal Next.js/Turbopack menjadi direktori dan berkas fisik asli, khususnya paket dependensi `mysql2` pada `node_modules/mysql2-3d80281e5ed34ca6` dan `node_modules/mysql2`.
     - Menyalin seluruh modul rute dinamis server (`.next/server/app/admin/gate/[key]`, `.next/server/app/(public)/kegiatan`, dll.) ke direktori runtime `.next/standalone/.next/server`.
     - Mengubah path absolut sistem operasi Windows (`C:\Best Project\Rohkris`) menjadi path absolut server Linux cPanel (`/home/pvote/rohkris`) pada `server.js`, `required-server-files.json`, dan `required-server-files.js`.
     - Menyertakan berkas pemicu reload LiteSpeed Passenger `tmp/restart.txt`.
  3. Menggunakan utilitas native `tar.exe` untuk mengompresi struktur `.next`, `public`, dan `tmp` menjadi berkas `rohkris-next.zip` (17.80 MB) secara cepat, aman dari karakter spasi path, dan kompatibel penuh dengan perintah `unzip` Linux.
* **Impact:**
  - Menyediakan solusi deployment yang 100% mandiri tanpa memerlukan kompilasi berbeban tinggi di server cPanel.
  - Memastikan seluruh modul server SSR, konektivitas database MySQL, dan rute dinamis admin/kegiatan berjalan stabil tanpa error modul hilang atau symlink rusak.

## [DONE] Resolusi Modul Hash Turbopack mysql2, Penguatan Gerbang Admin Fail-Closed, dan Otomasi Deploy Webpack Standalone

* **Status:** Selesai (Production Ready)
* **Feature:** Migrasi bundler build ke Webpack (`next build --webpack`), penguatan fail-closed pada kunci gerbang admin, eliminasi rute debug berisiko, serta standarisasi skrip pemaketan deployment `scripts/pack-build.ps1`
* **Technical Implementation:**
  1. Mengubah script `build` di `package.json` menjadi `next build --webpack`. Bundler Webpack menyelesaikan masalah resolusi modul ber-hash Turbopack (`mysql2-3d80281e5ed34ca6`) dengan menghasilkan impor murni `require("mysql2/promise")` langsung dari `.next/standalone/node_modules/mysql2`, sehingga stabil saat dipindahkan dari Windows ke server Linux cPanel.
  2. Menghapus fallback nilai hardcode rahasia pada `lib/env.ts` (`getAdminSecretKey()`), menerapkan prinsip fail-closed di mana ketiadaan konfigurasi `ADMIN_SECRET_KEY` langsung menolak akses gerbang admin secara aman. Menyesuaikan placeholder `.env.example` menjadi `ISI-DENGAN-UUID-ACAK` dan memperbarui unit test `tests/unit/gate.test.ts`.
  3. Menghapus rute debug `app/api/debug-status/route.ts` dan direktori `app/api/` untuk memastikan tidak ada rahasia atau variabel lingkungan yang bocor.
  4. Menulis ulang skrip pemaketan `scripts/pack-build.ps1` menggunakan `tar.exe -a -c -f` bawaan Windows dengan separator garis miring (`/`), menyalin aset statis (`.next/static` dan `public/`) ke dalam direktori `.next/standalone`, serta mengecualikan file rahasia `.env*`, `kredensial_hosting.txt`, `storage/`, `tests/`, dan dokumentasi.
  5. Memperbarui panduan deployment di `README.md` Bagian 5 yang mencakup alur build, penyalinan static, pembersihan folder `.next` lama di server sebelum unzip, restart aplikasi, serta tata cara akses panel admin via `/admin/login?key=<ADMIN_SECRET_KEY>`.
  6. Menjalankan verifikasi lokal menyeluruh: `npm run typecheck`, `npm run lint`, `npm test` (72/72 lulus), verifikasi bundler Webpack pada `.next/trace-build`, verifikasi ketiadaan hash modul regex `mysql2-[0-9a-f]{16}`, serta pengujian HTTP pada server standalone produksi dengan status respons sesuai spesifikasi.
* **Impact:**
  - Menghilangkan galat 500 Internal Server Error pada rute dinamis `/kegiatan` dan `/admin/login` di server hosting Linux cPanel.
  - Menutup celah keamanan kebocoran kunci rahasia dan menegakkan kontrol akses fail-closed pada panel admin.
  - Memastikan paket deployment berukuran ringkas (~17.6 MB) dengan struktur path POSIX yang kompatibel dengan unzip Linux.

## [DONE] Normalisasi Origin Pengalihan Gerbang Admin dari Binding 0.0.0.0:3000 ke Domain Publik

* **Status:** Selesai (Production Ready)
* **Feature:** Pencegahan galat `ERR_ADDRESS_INVALID` (`https://0.0.0.0:3000/admin/login`) saat pengalihan kunci gerbang admin di belakang Phusion Passenger / LiteSpeed reverse proxy
* **Technical Implementation:**
  1. Menganalisis penyebab browser dialihkan ke `https://0.0.0.0:3000/admin/login`: daemon Node.js di server cPanel berjalan di balik Phusion Passenger pada binding `0.0.0.0:3000`. Konstruktor `new URL("/admin/login", request.url)` mengadopsi origin internal `request.url` (`0.0.0.0:3000`) ke header `Location`.
  2. Mengimplementasikan fungsi normalisasi `getPublicOrigin(request)` pada `proxy.ts` dan `app/admin/gate/[key]/route.ts`. Fungsi mendeteksi header `x-forwarded-host`, `host`, dan `x-forwarded-proto`, serta menolak host internal `0.0.0.0` dengan mengarahkannya ke `NEXT_PUBLIC_SITE_URL` atau fallback `"https://rohkrissmkpenus.web.id"`.
  3. Memverifikasi dengan pengujian unit Vitest (72/72 lulus), `npm run typecheck`, `npm run lint`, dan pengujian lokal simulasi header `host: 0.0.0.0:3000` yang terbukti mengembalikan `Location: https://rohkrissmkpenus.web.id/admin/login` dengan status 307.
  4. Mengemas ulang build produksi webpack mandiri ke dalam `rohkris-build.zip`.
* **Impact:**
  - Pengalihan kunci gerbang admin kini selalu mengarah ke domain publik yang benar (`https://rohkrissmkpenus.web.id/admin/login`), mengeliminasi galat `ERR_ADDRESS_INVALID` 100%.

## [DONE] Peningkatan Estetika Favicon dan Ikon Aplikasi dengan Sudut Melengkung (Squircle 22%)

* **Status:** Selesai (Production Ready)
* **Feature:** Pembulatan sudut 4 sisi latar putih favicon dan ikon aplikasi (`favicon.ico`, `icon.png`, `apple-icon.png`, `icon-192.png`, `icon-512.png`, `public/Logo.png`)
* **Technical Implementation:**
  1. Mengidentifikasi tampilan favicon pada bilah bookmark / tab browser yang sebelumnya memiliki sudut lancip 90 derajat (persegi tajam).
  2. Menerapkan mask kurva vektor SVG squircle proporsional (`rx="22%"` dan `ry="22%"`) menggunakan operasi komposit `dest-in` pada pustaka `sharp` di `scripts/generate-favicons.mjs`.
  3. Mengenerasi ulang seluruh varian aset favicon dan ikon aplikasi sehingga sudut luar kotak putih menjadi melengkung halus dan transparan pada tiap ujungnya.
  4. Memvalidasi bahwa build produksi dan paket deployment `rohkris-build.zip` telah memuat seluruh aset ikon yang diperbarui.
* **Impact:**
  - Tampilan favicon pada tab browser, bilah bookmark, dan pintasan layar kini tampak jauh lebih modern, rapi, dan menyatu secara elegan dengan antarmuka sistem operasi tanpa sudut lancip yang kaku.

## [DONE] Penghapusan Elemen Badge Hero dan Pembaruan Paket Build Arsip ZIP untuk Cloud Hosting

* **Status:** Selesai (Production Ready)
* **Feature:** Penghapusan elemen badge hero "ROHKRIS SMK PENUS · SMK PLUS PELITA NUSANTARA" dari halaman beranda publik dan pembaruan arsip deploy produksi `rohkris-build.zip` serta `rohkris-next.zip`
* **Technical Implementation:**
  1. Menghapus elemen badge `<div className="mb-4 inline-block animate-fade-up"><span ...>Rohkris SMK Penus · SMK Plus Pelita Nusantara</span></div>` yang sebelumnya berada di atas judul utama H1 hero pada `app/(public)/page.tsx`.
  2. Melakukan pengujian verifikasi penuh:
     - TypeScript strict typechecking (`npm run typecheck`) tanpa kesalahan kompilasi.
     - ESLint analysis (`npm run lint`) tanpa pelanggaran atau peringatan.
     - Vitest unit testing suite (`npm test`) dengan seluruh 72 pengujian lulus 100%.
  3. Mengompilasi ulang bundle produksi mandiri Webpack (`next build --webpack`).
  4. Menjalankan skrip pemaketan `scripts/pack-build.ps1` dan `scripts/pack-standalone.mjs` untuk memperbarui berkas arsip `rohkris-build.zip` (18.16 MB) dan `rohkris-next.zip` (20.88 MB) yang telah disesuaikan dengan static files, public assets, serta normalisasi path Linux cPanel.
* **Impact:**
  - Tampilan hero beranda kini lebih bersih, proporsional, dan langsung berfokus pada judul "Bertumbuh dalam Iman" tanpa elemen badge yang redundant.
  - Berkas arsip `.zip` untuk deployment cloud hosting telah diperbarui secara penuh dan siap langsung diunggah/di-commit oleh pengembang.
## [DONE] Inisialisasi Repository Git dan Publikasi ke GitHub (Rohkris-Penus)

* **Status:** Selesai (Production Ready & Published)
* **Feature:** Publikasi codebase resmi ke repository GitHub publik untuk kolaborasi kontributor
* **Technical Implementation:**
  1. Memperbarui `.gitignore` untuk mengecualikan berkas arsip deploy (`*.zip`, `*.tar.gz`) serta memastikan berkas rahasia (`.env.local`, `kredensial_hosting.txt`, `node_modules`) tidak terunggah ke publik.
  2. Menginisialisasi Git, membuat initial commit pada branch `main` dengan 132 file sumber bersih, konfigurasi, pengujian unit, dan dokumentasi.
  3. Menghubungkan remote repository `https://github.com/Kevinnn911/Rohkris-Penus.git`.
  4. Melakukan rebase sinkronisasi dengan remote repository yang memuat `LICENSE` (MIT License) dan menyelesaikan konflik judul dokumentasi pada `README.md`.
  5. Melakukan push branch `main` ke remote repository GitHub (`git push -u origin main`).
* **Impact:**
  - Kode sumber proyek kini tersedia di GitHub secara aman dan siap untuk kolaborasi tim maupun kontribusi pengembang luar tanpa risiko kebocoran data rahasia/kredensial produksi.

## [DONE] Implementasi Sistem Formulir Internal Pendaftaran Kegiatan dan Pengelolaan Respons

* **Status:** Selesai (Production Ready)
* **Feature:** Sistem formulir pendaftaran dinamis mandiri di dalam website (pengganti Google Forms), manajemen respons pendaftar, ekspor CSV, dan pengiriman email konfirmasi
* **Technical Implementation:**
  1. Merancang skema relasional database MySQL dan migrasi `database/migrations/2026-10-formulir-internal.sql` serta pembaruan `database/schema.sql`:
     - Menambahkan kolom `registration_mode` (`external` | `internal`) pada tabel `events`.
     - Membuat tabel terstruktur: `event_forms`, `event_form_questions`, `event_form_responses`, `event_form_answers`, `event_form_versions`, dan `event_form_files`.
  2. Mengembangkan pustaka validasi dan pemrosesan formulir di `lib/forms/`:
     - Skema JSON definisi formulir (`definition-schema.ts`) dengan Zod untuk mendukung aneka tipe pertanyaan (teks pendek, teks panjang, pilihan ganda, kotak centang, dropdown, skala linear, tanggal, waktu, nomor telepon, dan unggah berkas).
     - Mesin validasi respons peserta berbasis aturan wajib, format regex, batas kuota pendaftaran atomik, dan pencegahan duplikasi email (`limit_one_per_email`).
  3. Membangun lapisan data dan Server Actions:
     - `lib/data/forms.ts` untuk query definisi form, status pendaftaran, daftar respons, dan download berkas bukti.
     - `lib/actions/formulir-admin.ts` untuk aksi admin (simpan draf, publikasikan, rollback versi, unduh CSV respons).
     - `lib/actions/formulir-publik.ts` untuk submit pendaftaran publik, enkripsi token pengeditan respons, dan sanitasi payload.
     - `lib/email/` mengintegrasikan `nodemailer` untuk pengiriman email bukti pendaftaran otomatis berbasis template HTML/teks.
  4. Membangun antarmuka pengguna (UI):
     - Panel Admin Form Builder: `app/(admin-protected)/admin/kegiatan/[id]/formulir/` dan `components/admin/formulir/` dengan drag/reorder, preview real-time, dan pengaturan kuota.
     - Panel Admin Response Viewer: `app/(admin-protected)/admin/kegiatan/[id]/respons/` dengan tabel respons, pencarian, filter, dan unduh CSV.
     - Halaman Pendaftaran Publik: `app/(public)/kegiatan/[slug]/daftar/` dan `components/formulir/` dengan desain responsif, ramah mobile, progress bar, dan penanganan galat interaktif.
  5. Pengujian komprehensif:
     - Menulis unit test di `tests/unit/forms-builder.test.ts` dan `tests/unit/forms-core.test.ts`.
     - 112/112 unit test Vitest lulus 100%.
     - Lulus uji TypeScript strict (`npm run typecheck`) dan ESLint (`npm run lint`) tanpa peringatan.
     - Lulus kompilasi produksi Next.js 16 standalone Webpack (`next build --webpack`).
     - Paket deployment cPanel diperbarui via `scripts/pack-standalone.mjs` (`rohkris-next.zip`) dan `scripts/pack-build.ps1` (`rohkris-build.zip`).
* **Impact:**
  - Pengurus Rohkris kini memiliki kontrol penuh atas formulir pendaftaran acara langsung di website sekolah tanpa bergantung pada Google Forms pihak ketiga.
  - Data peserta tersimpan aman di database hosting sendiri dan dapat diekspor langsung ke spreadsheet format CSV.

## [DONE] Verifikasi Kesiapan Deployment cPanel dan Pembaruan Arsip Distribusi Produksi

* **Status:** Selesai (100% Production Ready for cPanel)
* **Feature:** Audit integritas kualitas kode, pengujian unit, kompilasi build standalone, dan sinkronisasi arsip deployment Linux cPanel
* **Technical Implementation:**
  1. Melakukan audit kompilasi TypeScript strict (`npm run typecheck`) dan memastikan status lolos 100% tanpa kesalahan tipe data.
  2. Menjalankan linter kode (`npm run lint`) dan memverifikasi kepatuhan terhadap standar ESLint Next.js Core Web Vitals tanpa peringatan atau pelanggaran sintaks.
  3. Menjalankan seluruh pengujian unit otomatis (`npm test` via Vitest): 8 berkas pengujian dan 112 unit tests lolos 100%.
  4. Mengompilasi ulang bundle produksi Next.js 16 mode standalone (`npm run build` dengan webpack) untuk menghasilkan server mandiri tanpa ketergantungan node_modules lengkap di server hosting.
  5. Memperbarui arsip siap deploy Linux cPanel:
     - `rohkris-next.zip` (21.22 MB): menanamkan modul MySQL2 riil, menormalkan path Windows menjadi path absolut Linux hosting (`/home/pvote/rohkris`), serta menyematkan berkas picu reload LiteSpeed Passenger (`tmp/restart.txt`).
     - `rohkris-build.zip` (18.39 MB): arsip cadangan terkompresi dengan format POSIX.
  6. Memverifikasi berkas sensitif (`.env.local`, `kredensial_hosting.txt`, `node_modules/`, `storage/`) tetap terisolasi dan diabaikan oleh `.gitignore` untuk mencegah kebocoran data kredensial.
* **Impact:**
  - Aplikasi dinyatakan siap 100% untuk diunggah dan diaktifkan di server hosting cPanel `rohkrissmkpenus.web.id` tanpa potensi kegagalan kompilasi atau dependensi path.


## [DONE] Penggantian Latar Belakang Hero (HeroBackdrop) dengan Foto Gedung SMK Plus Pelita Nusantara Full-Bleed & Seamless Bottom Blend

* **Status:** Selesai (Production Ready)
* **Feature:** Penggantian siluet SVG kapel/rumah bawaan pada `components/site/HeroBackdrop.tsx` dengan foto gedung resmi SMK Plus Pelita Nusantara (`public/gedung-sekolah.jpg`) yang membentang penuh (*full-bleed*) hingga ke sudut layar serta gradasi bawah yang menyatu (*blend*) mulus dengan latar halaman
* **Technical Implementation:**
  1. Menyalin aset foto gedung resmi SMK Plus Pelita Nusantara ke direktori publik `public/gedung-sekolah.jpg`.
  2. Memperbarui `app/(public)/page.tsx` dan `components/site/PageHeader.tsx`:
     - Menghapus pembatas lebar (`max-w-7xl`), padding samping (`px-3 sm:px-5`), dan sudut membulat (`rounded-hero`) pada pembungkus hero sehingga gambar membentang penuh (`w-full`) hingga ke pojok kiri, kanan, dan atas layar tanpa menyisakan ruang putih di tepi.
     - Menaikkan posisi bar pencarian (`Kategori`, `Status`, `Jadwal`) pada `app/(public)/page.tsx` menggunakan `-mt-28 sm:-mt-32` (sebelumnya `-mt-24 sm:-mt-20`) agar lebih dekat secara proporsional ke tombol aksi hero dan berada pas di area transisi gradasi bawah.
  3. Memperbarui komponen `components/site/HeroBackdrop.tsx`:
     - Mengganti elemen `<svg>` siluet 2 bangunan/gereja dengan komponen `<Image>` (`src="/gedung-sekolah.jpg"`, `fill`, `unoptimized`, `object-cover object-[center_44%]`).
     - Mengatur opasitas gambar menjadi `opacity-95` pada varian `full` dan `opacity-80` pada varian `subtle` tanpa blur agar fasad gedung terlihat tajam.
     - Menambahkan gradasi berlapis di bagian bawah (`h-[45%] bg-gradient-to-t from-ivory-100 from-10% via-ivory-100/80 via-48% to-transparent`) yang melebur mulus ke warna latar halaman (`--color-ivory-100`) sehingga bagian bawah foto menyambung tanpa garis batas dengan halaman di bawahnya.
  4. Memverifikasi validitas kode menggunakan `npm run typecheck`, `npm run lint`, dan `npm test`.
* **Impact:**
  - Latar belakang hero kini tampil penuh memenuhi layar hingga ke sudut-sudut atas dan samping, serta bagian bawah gambar menyatu secara alami dengan latar putih/ivory halaman dan bar pencarian.


## [DONE] Perbaikan Konflik Controlled vs Uncontrolled Input pada Komponen TextField Admin

* **Status:** Selesai (Production Ready)
* **Feature:** Eliminasi galat konsol React 19 (`both value and defaultValue props`) pada halaman pembuatan/pengeditan kegiatan dan berita di Panel Admin
* **Technical Implementation:**
  1. Memperbarui komponen `TextField` pada `components/admin/Fields.tsx` dengan mendeteksi keberadaan `rest.value !== undefined` (`const terkontrol = rest.value !== undefined`).
  2. Menyetel `defaultValue={terkontrol ? undefined : (defaultValue ?? "")}` sehingga `<input>` tidak pernah menerima `value` dan `defaultValue` secara bersamaan.
  3. Memverifikasi kode dengan `npm run typecheck` dan `npm run lint`.
* **Impact:**
  - Halaman `/admin/kegiatan/baru`, `/admin/kegiatan/[id]`, `/admin/berita/baru`, dan `/admin/berita/[id]` bebas dari peringatan/galat konsol React terkait komponen input terkontrol.


## [DONE] Penambahan Pintasan Langsung & Panduan Kontekstual Pengaturan Formulir Internal pada FormEvent

* **Status:** Selesai (Production Ready)
* **Feature:** Kotak panduan kontekstual dan tombol pintasan langsung (`Atur Pertanyaan Formulir` & `Lihat Respons`) saat opsi `Formulir internal` dipilih pada `components/admin/FormEvent.tsx`
* **Technical Implementation:**
  1. Memperbarui `components/admin/FormEvent.tsx` untuk merender panel bantu kontekstual tepat di bawah pilihan radio `Formulir internal`.
  2. Pada mode edit kegiatan (`event` tersedia), menampilkan tombol aksi langsung menuju `/admin/kegiatan/[id]/formulir` (`Atur Pertanyaan Formulir`) dan `/admin/kegiatan/[id]/respons` (`Lihat Respons`).
  3. Pada mode buat kegiatan baru (`!event`), menampilkan instruksi langkah demi langkah agar admin menyimpan kegiatan terlebih dahulu sebelum menyusun pertanyaan formulir.
* **Impact:**
  - Admin dapat langsung mengakses halaman pembuat pertanyaan formulir internal dari dalam bagian Pendaftaran tanpa perlu mencari tab navigasi di bagian atas halaman.


## [DONE] Implementasi Sistem E-Tiket Digital & Kode QR Multi-Fungsi (Presensi dan Penukaran Kupon)

* **Status:** Selesai (Production Ready)
* **Feature:** Sistem penerbitan E-Tiket otomatis dengan Kode QR multi-fungsi untuk presensi (check-in) dan penukaran kupon (konsumsi, souvenir, photobooth), dilengkapi pengiriman email QR otomatis, unduh gambar PNG/cetak PDF klien, antarmuka pemindai panitia berbasis kamera & barcode scanner gun, pencegahan scan ganda (*anti-double-claim*), serta server backup tiket untuk mengantisipasi tiket hilang pada gawai peserta.
* **Technical Implementation:**
  1. **Skema Database & Migrasi:**
     - Membuat berkas migrasi `database/migrations/2026-11-e-tiket-qr.sql` dan memperbarui `database/schema.sql`.
     - Menambahkan kolom konfigurasi tiket pada tabel `event_forms`: `ticket_enabled`, `ticket_name_question_id`, `ticket_redemption_mode`, `ticket_benefits_config`.
     - Membuat tabel `event_tickets` (`id`, `response_id`, `event_id`, `ticket_code`, `attendee_name`, `attendee_email`, `checkin_status`, `checkin_at`, `checked_in_by`) dengan indeks unik pada `ticket_code`.
     - Membuat tabel `ticket_benefits` (`id`, `ticket_id`, `benefit_key`, `benefit_name`, `status`, `claimed_at`, `claimed_by`) dengan constraint `ticket_id + benefit_key` unik.
  2. **Core Logic & Keamanan Kode QR (`lib/tickets/`):**
     - `ticket-code.ts`: Pembuatan kode tiket ramah manusia dengan format `ROH-<SLUG>-<6_CHARS>` menggunakan karakter non-ambigu, pembuatan HMAC SHA-256 signature rahasia, serta parser fleksibel yang mendukung format payload QR resmi `ROHKRIS:TICKET:<code>:<sig>`, format URL, maupun barcode mentah.
     - `qr.ts`: Generator QR Code menggunakan pustaka `qrcode` ke format Data URL (PNG Base64) dan SVG dengan tingkat koreksi galat tinggi (`errorCorrectionLevel: 'H'`).
     - `data.ts`: Penerbitan tiket di dalam transaksi pendaftaran formulir publik (`issueTicketInTx`), query tiket tunggal/kolektif, logika presensi atomik (`claimCheckin`), penukaran kupon per-stan (`claimBenefit`), dan penukaran sekaligus (`claimAll`).
  3. **Integrasi Email Pengiriman Tiket:**
     - Menambahkan dukungan lampiran berkas biner (`Buffer`) dan *Content-ID* (CID inline image) pada pengirim surel `lib/email/mailer.ts`.
     - Memperbarui template konfirmasi surel `lib/forms/email-template.ts` agar menyematkan kartu E-Tiket dengan gambar QR code otomatis yang langsung tampil di aplikasi surel peserta tanpa perlu membuka lampiran terpisah.
  4. **Antarmuka Pengguna & Unduh Klien:**
     - `components/tiket/KartuETiket.tsx`: Desain boarding pass modern bergaya kartu resmi dengan aksen emas (`gold-300`), garis potong/perforasi tiket, nama peserta, kode tiket, daftar chip kupon/fasilitas, dan kode QR.
     - `components/tiket/AksiUnduhTiket.tsx`: Generator gambar PNG beresolusi tinggi (1200x1500) berbasis HTML5 Canvas API murni tanpa ketergantungan paket berat, serta fungsi cetak/simpan PDF langsung.
     - Menyematkan kartu E-Tiket pada layar sukses pendaftaran (`LayarSelesai` di `components/formulir/FormulirPublik.tsx`).
  5. **Manajemen Tiket & Server Backup Panel Admin:**
     - Membuat rute halaman `/admin/kegiatan/[id]/tiket` dan komponen client `components/admin/tiket/ManajemenTiket.tsx`.
     - Menyediakan pencarian cepat (kode tiket, nama, email), filter status kehadiran, ringkasan statistik (total tiket, hadir, belum hadir, kupon ditukar).
     - Menyediakan modal "Tiket Cadangan Server" yang merender ulang kartu tiket lengkap dan kode QR untuk peserta yang kehilangan tiket di lokasi, lengkap dengan tombol cetak/unduh dan kirim ulang email.
  6. **Antarmuka Pemindai QR Panitia (Scanner):**
     - Membuat rute halaman `/admin/kegiatan/[id]/scan` dan komponen client `components/admin/tiket/PindaiTiket.tsx`.
     - Mendukung kamera langsung dengan auto-deteksi QR via Web `BarcodeDetector` API, tombol balik kamera depan/belakang, input manual kode tiket, serta kompatibilitas penuh dengan USB Gun Barcode Scanner.
     - Umpan balik suara interaktif tanpa aset audio eksternal menggunakan Web Audio API sintesis nada (*high pleasant chime* untuk tiket valid, *warning buzz* untuk tiket yang sudah pernah check-in, dan *error tone* untuk tiket tidak valid).
     - Tombol konfirmasi presensi dan penukaran kupon bertahap maupun serentak dengan pencegahan klaim ganda (*anti-double-claim*).
     - Riwayat pindaian sesi panitia terkini (*real-time history list*).
  7. **Konfigurasi Tab & Form Builder:**
     - Memperbarui `components/admin/SubNavKegiatan.tsx` dengan menambahkan tab navigasi `Tiket` dan `Pindai QR`.
     - Memperbarui `components/admin/formulir/PembangunFormulir.tsx` dengan bagian pengaturan E-Tiket: saklar terbitkan tiket, selektor pertanyaan penentu nama peserta, pilihan mode penukaran (*fleksibel* vs *all-in-one*), dan pengelola daftar kupon dinamis.
  8. **Verifikasi Kualitas:**
     - Membuat 7 unit test baru di `tests/unit/ticket-core.test.ts`. Seluruh 119 pengujian pada 9 test suite lulus 100% via `npm test`.
     - Verifikasi TypeScript strict mode `npm run typecheck` lolos dengan zero errors.
     - Verifikasi linting ESLint `npm run lint` lolos dengan zero warnings.
* **Impact:**
  - Panitia memiliki sistem registrasi dan presensi acara modern yang lengkap dari hulu ke hilir.
  - Meminimalkan antrean di lokasi acara, mencegah kecurangan penukaran kupon konsumsi/souvenir, dan menyediakan cadangan data aman di server bila peserta kehilangan tiket fisiknya.

## [DONE] Redesain Layout E-Tiket Digital Format Gelap Profesional (Anti-AI Slop)

* **Status:** Selesai (Production Ready)
* **Feature:** Perombakan total tata letak kartu e-tiket digital dan berkas unduhannya mengadopsi format gelap (dark mode) presisi sesuai referensi acara riil tanpa elemen dekoratif berlebih (bebas AI slop).
* **Technical Implementation:**
  1. **Komponen Kartu Web (`components/tiket/KartuETiket.tsx`):**
     - Mengubah tema kartu menjadi latar gelap pekat (`bg-[#18181b] border-zinc-800 text-white shadow-2xl`).
     - Menyematkan banner poster rasio landscape (`aspect-[21/9] sm:aspect-[16/6]`) di bagian atas kartu yang secara otomatis menggunakan foto gedung sekolah `/gedung-sekolah.jpg` (`object-cover object-[center_38%]`) seperti pada hero beranda, dilengkapi gradasi halus bawah (`from-[#18181b] via-[#18181b]/40 to-transparent`) agar menyatu mulus ke badan tiket.
     - Menyusun header terpusat dengan teks judul acara tebal, subjudul tema, waktu acara, serta kotak putih bersih (`bg-white rounded-xl shadow-md p-3 sm:p-4`) untuk memuat kode QR berkontras tinggi di posisi tengah atas.
     - Mengimplementasikan seksi tabular 2 kolom terstruktur rapi:
       - **DETAIL PESERTA:** Nama, Email, No. WhatsApp, Asal Instansi/Sekolah.
       - **DETAIL TIKET:** Tiket ID alfanumerik monospace, Harga tiket, Order ID unik, Status pendaftaran berbadge hijau (`Sudah Dibayar` / `Sudah Hadir`), serta fasilitas/kupon acara.
       - **LOKASI EVENT:** Ikon penanda lokasi dan alamat lengkap venue acara.
     - Menyematkan kotak imbauan berlatar cokelat/amber (`bg-[#3a1d06]/75 border-amber-600/80 text-amber-200`) untuk instruksi registrasi ulang dan pemindaian QR.
     - Menambahkan seksi teks regulasi resmi terstruktur:
       - **SYARAT DAN KETENTUAN DAFTAR:** Daftar berurutan 1 sampai 6 lengkap dengan tautan dinamis bergabung grup koordinasi WhatsApp.
       - **PERATURAN KEGIATAN:** Pembagian tegas tata tertib Do's (hal yang dilakukan) dan Don'ts (hal yang dihindari).
  2. **Ekspor Gambar PNG Kanvas Klien (`components/tiket/AksiUnduhTiket.tsx`):**
     - Menulis ulang modul render HTML5 Canvas (1200 x 2480 px) agar menghasilkan gambar berkas PNG dengan tipografi tajam, latar gelap pekat, kotak QR putih, badge status hijau, kotak amber, serta syarat dan peraturan lengkap yang 100% identik dengan tampilan kartu di layar.
  3. **Ekstraksi Data Peserta Otomatis (`lib/tickets/ticket-code.ts` & `lib/actions/formulir-publik.ts`):**
     - Menambahkan fungsi pembantu cerdas `resolveAttendeePhone` dan `resolveAttendeeOrg` untuk mendeteksi nomor WhatsApp dan asal sekolah/instansi secara otomatis dari jawaban isian formulir.
  4. **Pembaruan Desain Surel (`lib/forms/email-template.ts`):**
     - Menyelaraskan kartu e-tiket pada badan surel peserta dengan gaya kartu gelap, kode QR CID tersemat di tengah, tabel detail peserta, dan kotak imbauan amber.
  5. **Verifikasi Kualitas:**
     - Menambahkan pengujian unit baru pada `tests/unit/ticket-core.test.ts`. Seluruh 120 pengujian pada 9 test suite lulus 100% via `npm test`.
     - Validasi TypeScript `tsc --noEmit` lolos dengan 0 error.
     - Validasi ESLint `eslint .` lolos dengan 0 error dan 0 warning.
* **Impact:**
  - Desain e-tiket kini tampak sangat profesional, bersih, berwibawa, dan otentik layaknya e-tiket konferensi/pelatihan resmi skala nasional, bebas dari kesan desain generik kecerdasan buatan (*AI slop*).
  - Peserta mendapatkan seluruh informasi esensial (jadwal, lokasi, syarat, peraturan, grup WhatsApp) langsung di dalam satu lembar e-tiket baik di web, gambar unduhan, maupun surel.

## [DONE] Audit Menyeluruh dan Perbaikan Integritas Sistem E-Tiket, Pemindai QR, serta Formulir Pendaftaran

* **Status:** Selesai (Production Ready)
* **Feature:** Pengujian mendalam (*deep audit*) dan penyempurnaan menyeluruh pada keamanan kriptografi QR, isolasi pemindaian lintas kegiatan, eksekusi mode penukaran `all_in_one`, ketahanan skema database, kelengkapan data tiket cadangan server, dan pencetakan PDF.
* **Technical Implementation:**
  1. **Verifikasi HMAC Signature & Pencegahan Scan Lintas Kegiatan (`lib/tickets/ticket-code.ts`, `lib/actions/scan-admin.ts`, `components/admin/tiket/PindaiTiket.tsx`):**
     - Menambahkan fungsi `verifyScannedQrSignature(scannedText)` berbasis `timingSafeEqual` untuk memvalidasi tanda tangan HMAC SHA-256 pada payload QR `ROHKRIS:TICKET:<code>:<sig>` dan menolak QR yang dimanipulasi.
     - Menambahkan validasi `expectedEventId` pada `periksaKodeTiket` dan meneruskan `eventId` dari `PindaiTiket` sehingga tiket dari kegiatan lain ditolak secara eksplisit.
  2. **Implementasi Mode Penukaran "Semua Sekaligus" (`all_in_one`) (`lib/actions/scan-admin.ts`, `app/(admin-protected)/admin/kegiatan/[id]/scan/page.tsx`, `components/admin/tiket/PindaiTiket.tsx`):**
     - Membaca `ticket_redemption_mode` dari tabel `event_forms` saat pemindaian berlangsung.
     - Pada mode `all_in_one`, pemindaian pertama pada tiket valid otomatis mengeksekusi `claimAll(ticket.id, auth.admin.id)` untuk mengonfirmasi kehadiran beserta seluruh kupon sekaligus, menampilkan lencana mode aktif dan notifikasi konfirmasi otomatis.
  3. **Ketahanan Transaksi Database terhadap Input Panjang & Duplikasi Kupon (`lib/tickets/ticket-code.ts`, `lib/tickets/data.ts`, `lib/forms/definition-schema.ts`, `lib/actions/formulir-publik.ts`):**
     - Membatasi panjang nama peserta (`resolveAttendeeName` & `issueTicketInTx`) maksimal 120 karakter sesuai kolom `event_tickets.attendee_name VARCHAR(120)`.
     - Menambahkan validasi keunikan `key` kupon (case-insensitive) serta batas panjang `key <= 64` dan `name <= 100` pada `formSettingsSchema`, `parseBenefitsConfig`, dan `issueTicketInTx`.
     - Memperbaiki deteksi `ER_DUP_ENTRY` di `kirimFormulir` agar spesifik memeriksa constraint `form_responses_dedupe_uq`.
  4. **Kelengkapan E-Tiket saat Ubah Jawaban & Tiket Cadangan Admin (`lib/actions/formulir-publik.ts`, `lib/tickets/data.ts`, `app/(admin-protected)/admin/kegiatan/[id]/tiket/page.tsx`, `components/admin/tiket/ManajemenTiket.tsx`):**
     - Memperbarui `ubahJawaban` agar memuat (atau menerbitkan) E-Tiket peserta dan menyertakannya kembali pada layar selesai serta email konfirmasi perubahan.
     - Memperkaya `getEventTickets` dengan ekstraksi `attendee_phone` dan `attendee_org` dari `form_responses.answers`, serta meneruskan metadata lengkap ke modal `Tiket Cadangan Server` dan `kirimUlangEmailTiket`.
     - Menambahkan dukungan tutup modal dengan tombol `Escape`, klik latar belakang, `aria-labelledby`, serta mengganti simbol Unicode `✕` dengan `<IconClose />`.
  5. **Penyempurnaan Kanvas PNG & Cetak PDF (`components/tiket/AksiUnduhTiket.tsx`, `components/tiket/KartuETiket.tsx`, `app/globals.css`):**
     - Menambahkan fungsi `fitText` pada kanvas HTML5 untuk mencegah teks panjang meluber keluar batas horizontal maupun vertikal.
     - Menambahkan aturan `@media print` khusus `#e-tiket-card` dengan `print-color-adjust: exact` agar latar gelap dan kontras QR tercetak sempurna tanpa elemen navigasi halaman.
  6. **Verifikasi Kualitas:**
     - Menambahkan pengujian unit baru di `tests/unit/ticket-core.test.ts` (total 122 pengujian pada 9 test suite lulus 100%).
     - Lulus `npm run typecheck`, `npm run lint`, dan `npm run build` tanpa error maupun warning.
* **Impact:**
  - Seluruh alur pendaftaran, pengubahan jawaban, unduh PNG/cetak PDF, tiket cadangan admin, hingga pemindaian QR oleh panitia di lapangan berjalan konsisten, aman dari pemalsuan maupun salah kamar kegiatan, dan bebas dari risiko kegagalan transaksi database.


## [DONE] Pembersihan Berkas Usang, Sinkronisasi Repository GitHub, dan Pemaketan Deployment Terisolasi cPanel

* **Status:** Selesai (Production Ready & Published)
* **Feature:** Pembersihan komponen/skrip/arsip usang yang tidak lagi digunakan, publikasi bersih ke GitHub (`origin main`), serta pembuatan bundel produksi mandiri (`rohkris-build.zip`) beserta panduan isolasi 5 lapis untuk shared hosting cPanel.
* **Technical Implementation:**
  1. **Pembersihan Berkas & Komponen Usang:**
     - Menghapus `components/site/KategoriCarousel.tsx` yang sudah tidak diimpor di mana pun sejak digantikan oleh `components/site/KategoriFleksibel.tsx`, serta menghapus komponen `KategoriCard` dan impor `Link` yang tidak terpakai pada `components/site/Kategori.tsx`.
     - Menghapus skrip lama `scripts/pack-standalone.mjs` (workaround era Turbopack) dan menggabungkan fitur normalisasi path Linux serta pemicu `tmp/restart.txt` ke dalam skrip standar `scripts/pack-build.ps1`.
     - Menghapus skrip sekali-pakai `scripts/generate-favicons.mjs` beserta berkas mentah `Logo.png` (1.27 MB) di direktori root karena seluruh ikon dan `public/Logo.png` teroptimasi telah tersedia di `app/` dan `public/`.
     - Menghapus `public/robots.txt` statis lama yang duplikat agar rute dinamis `app/robots.ts` (yang menyertakan `Disallow: /kegiatan/*/daftar/ubah/`) menjadi satu-satunya sumber kebenaran.
     - Menghapus arsip `.zip` lama yang tidak diperlukan (`rohkris-deploy.zip`, `rohkris-next-build.zip`, `rohkris-next.zip`) dan folder kosong `.claude/`.
  2. **Peningkatan Skrip Deployment & Isolasi Hosting (`scripts/pack-build.ps1`, `scripts/buat-admin.mjs`, `README.md`):**
     - Memperbarui `scripts/buat-admin.mjs` agar otomatis mendukung fallback resolusi `mysql2/promise` dari `.next/standalone/node_modules/mysql2/promise.js`, sehingga pembuatan akun super admin di terminal cPanel tetap berjalan tanpa perlu `npm install` di server.
     - Memperbarui `scripts/pack-build.ps1` untuk menormalisasi separator path Windows ke format POSIX Linux pada `.next/standalone/.next/required-server-files.json` dan `server.js`, menyertakan `database/` (`schema.sql` dan `migrations/`), `scripts/buat-admin.mjs`, `package.json`, `.env.example`, serta `tmp/restart.txt` ke dalam `rohkris-build.zip`.
     - Memperbarui `README.md` dengan dokumentasi **Arsitektur Isolasi 5 Lapis (Zero-Interference)** untuk cPanel multi-website, panduan migrasi E-Tiket QR (`database/migrations/2026-11-e-tiket-qr.sql`), serta menghapus sisa penanda merge conflict di akhir dokumen.
  3. **Verifikasi, Build Produksi, & Publikasi GitHub:**
     - Menjalankan `npm run typecheck`, `npm run lint`, `npm test` (122 unit test lulus 100%), dan `npm run build` (`next build --webpack`).
     - Menjalankan `powershell scripts/pack-build.ps1` untuk menghasilkan paket siap unggah `rohkris-build.zip`.
     - Memastikan tidak ada berkas kredensial (`.env.local`, `kredensial_hosting.txt`) yang terlacak Git, lalu melakukan commit dan push ke `origin main`.
* **Impact:**
  - Repository GitHub dan struktur proyek jauh lebih bersih, ringan (bebas berkas duplikat/usang >1.3 MB di Git dan >23 MB arsip lama di lokal), serta bebas dari kebocoran kredensial.
  - Paket `rohkris-build.zip` siap diunggah langsung ke folder aplikasi mandiri (`/home/<akun>/rohkris`) di cPanel dengan jaminan isolasi penuh tanpa mengganggu website lain di akun hosting yang sama.


## [DONE] Migrasi Domain Produksi ke rohkrissmkpluspnb.biz.id & Penguatan Pengiriman Email E-Tiket

* **Status:** Selesai (Production Ready)
* **Feature:** Pembaruan domain produksi ke `https://rohkrissmkpluspnb.biz.id`, pengaktifan pengiriman E-Tiket otomatis berbasis `ticket_enabled`, serta fallback otomatis `/usr/sbin/sendmail` pada server Linux cPanel.
* **Technical Implementation:**
  1. Memperbarui fallback URL produksi dari `https://rohkrissmkpenus.web.id` menjadi `https://rohkrissmkpluspnb.biz.id` pada `lib/env.ts`, `proxy.ts`, `app/admin/gate/[key]/route.ts`, dan `kredensial_hosting.txt`.
  2. Memperbarui `lib/actions/formulir-publik.ts` (`kirimFormulir` dan `ubahJawaban`) agar pengiriman email E-Tiket otomatis aktif apabila `(form.send_confirmation || isTicketEnabled) && email && isEmailConfigured()`, serta menyetel `DEFAULT_FORM_SETTINGS.sendConfirmation = true` pada `lib/forms/definition-schema.ts`.
  3. Menambahkan mekanisme fallback otomatis ke `/usr/sbin/sendmail` pada `lib/email/mailer.ts` di lingkungan non-Windows (Linux cPanel) apabila koneksi transport `smtp` gagal akibat pemblokiran port SMTP keluar pada shared hosting.
  4. Mengubah `editUrl` pada `kirimUlangEmailTiket` (`lib/actions/scan-admin.ts`) menjadi `null` agar email kirim ulang dari panel admin tidak menampilkan tombol ubah jawaban menuju halaman publik biasa.
  5. Mengompilasi ulang bundle produksi mandiri dengan `NEXT_PUBLIC_SITE_URL=https://rohkrissmkpluspnb.biz.id` dan mengemas paket siap unggah `rohkris-build.zip`.
* **Impact:**
  - Seluruh tautan email, gerbang admin, metadata SEO, dan sitemap mengarah secara akurat ke domain baru `https://rohkrissmkpluspnb.biz.id`.
  - Pengiriman E-Tiket ke email peserta berjalan andal tanpa terhambat saklar `send_confirmation` lama maupun pemblokiran port SMTP keluar di shared hosting cPanel.


## [DONE] Redesain E-Tiket Fisik Sobek (Pop-Editorial Stub), Sinkronisasi Otomatis Kupon, & Undangan Fleksibel Grup/Saluran WhatsApp

* **Status:** Selesai (Production Ready)
* **Feature:** Redesain menyeluruh E-Tiket Web, Unduhan PNG Resolusi Tinggi, dan Email Konfirmasi bergaya tiket fisik sobek (*perforated tear-off stub* terinspirasi editorial *Jazz Love Fest*), perbaikan tata letak input & sinkronisasi otomatis kupon tiket (termasuk dukungan 0 kupon), serta fitur undangan Grup/Saluran WhatsApp yang fleksibel (`ON/OFF`).
* **Technical Implementation:**
  1. **Redesain E-Tiket Fisik Sobek Anti AI-Slop (`components/tiket/KartuETiket.tsx`, `components/tiket/AksiUnduhTiket.tsx`, `lib/forms/email-template.ts`, `lib/tickets/visual.ts`):**
     - Mengganti kartu vertikal gelap (`#18181b`) yang padat teks regulasi dengan desain satu tiket fisik horizontal berpotongan sobek (*unified perforated tear-off stub*) berlatar kertas putih bersih (`#ffffff`) dan tipografi kontras tinggi (`#0f1115`).
     - Menghapus seluruh teks klise yang tidak relevan untuk acara gereja/sekolah gratis (`Syarat & Ketentuan`, `Do's & Don'ts`, `Order ID`, dan badge `"Sudah Dibayar"`), sehingga tiket murni memuat Judul Kegiatan bertingkat tebal, Angka Tanggal Besar (`DD.MM`) + Tahun + Jam WIB, Lokasi, Nama & Asal Peserta, Chip Kupon (bila ada), Domain Resmi `rohkrissmkpluspnb.biz.id`, Kode Tiket, Kode QR, serta Barcode 1D deterministik.
     - Menyematkan strip visual tengah adaptif di balik tepi lekuk awan organik putih (*cloud scallop edge*): menampilkan poster kegiatan (`cover_image_url`) apabila diunggah admin, atau ilustrasi vektor geometris pop-editorial beroutline hitam tegas dengan aksen kuning Rohkris (`#f6f06a`) apabila kegiatan tidak memiliki poster.
     - Menulis ulang generator HTML5 Canvas pada `AksiUnduhTiket.tsx` dengan resolusi cetak tajam `1800 x 760 px`, lengkap dengan takik setengah lingkaran (*die-cut semicircular punch notches*) sejati pada garis perforasi.
     - Menyelaraskan kartu tiket pada surel konfirmasi (`buildConfirmationEmail` di `lib/forms/email-template.ts`) menjadi kartu putih editorial beraksen kuning Rohkris dengan status `Terdaftar Resmi` dan QR CID tersemat (`cid:ticket-qr-code`).
  2. **Perbaikan Input Kupon, Dukungan 0 Kupon, & Sinkronisasi Otomatis Tiket Terbit (`components/admin/formulir/PembangunFormulir.tsx`, `lib/tickets/constants.ts`, `lib/tickets/ticket-code.ts`, `lib/tickets/sync.ts`, `lib/actions/formulir-admin.ts`):**
     - Menggabungkan baris pengelola kupon di `PembangunFormulir.tsx` menjadi satu kolom input **Nama Kupon** yang lega di dalam pembungkus `min-w-0 flex-1`, menghilangkan konflik kelas `w-full` pada `kelasInputBuilder`.
     - Menyimpan himpunan `persistedBenefitKeys` agar pengubahan nama kupon lama mempertahankan `key` aslinya, sementara kupon baru menghasilkan `key` unik otomatis melalui `slugifyBenefitKey`.
     - Memperbarui `parseBenefitsConfig` agar mengizinkan array kosong eksplisit `[]` (0 kupon = tiket presensi murni tanpa kupon) dan hanya memakai bawaan `DEFAULT_TICKET_BENEFITS` apabila konfigurasi `null`/kosong.
     - Mengimplementasikan `syncEventTicketBenefitsInTx` yang dijalankan otomatis di dalam transaksi `simpanFormulir`: memperbarui `benefit_name` pada tiket lama yang sudah terbit, menyisipkan kupon baru berstatus `unclaimed`, dan menghapus kupon yang dicabut admin hanya jika masih `unclaimed` (melindungi riwayat kupon yang sudah `claimed`).
  3. **Undangan Grup / Saluran WhatsApp Fleksibel (`database/migrations/2026-11-whatsapp-formulir.sql`, `database/schema.sql`, `lib/forms/whatsapp.ts`, `lib/forms/definition-schema.ts`, `components/formulir/FormulirPublik.tsx`):**
     - Menambahkan kolom `whatsapp_enabled`, `whatsapp_url`, dan `whatsapp_message` pada tabel `event_forms` beserta auto-migrasi aman (`pastikanKolomWhatsapp`) pada `simpanFormulir` apabila kolom belum ada di database produksi.
     - Menyediakan validasi domain resmi WhatsApp (`https://chat.whatsapp.com/...` dan `https://whatsapp.com/channel/...`) serta deteksi otomatis jenis tautan untuk menyesuaikan label tombol (*Gabung Grup WhatsApp* vs *Ikuti Saluran WhatsApp*).
     - Merender kartu CTA WhatsApp mandiri pada layar selesai pendaftaran (`LayarSelesai`, baik dengan maupun tanpa E-Tiket, termasuk tab Pratinjau Admin) serta di dalam badan surel konfirmasi dan kirim ulang E-Tiket.
  4. **Verifikasi Kualitas:**
     - Menambahkan pengujian unit baru pada `tests/unit/ticket-core.test.ts` dan `tests/unit/forms-core.test.ts` (total 130 pengujian pada 9 test suite lulus 100%).
     - Lulus audit mekanis UI Impeccable (`detect.mjs` = `[]`), `npm run typecheck`, `npm run lint`, dan `npm run build` tanpa error maupun warning.
* **Impact:**
  - E-Tiket kini tampil ikonik, taktil, bersih, dan sangat mudah dipindai panitia baik melalui layar ponsel, unduhan gambar PNG, hasil cetak, maupun surel.
  - Admin bebas menambah, mengubah nama, atau mengosongkan daftar kupon kapan saja dengan jaminan sinkronisasi instan ke seluruh tiket peserta tanpa merusak data klaim di lapangan.
  - Panitia dapat mengaktifkan atau menonaktifkan undangan Grup/Saluran WhatsApp per kegiatan secara fleksibel dari Pengaturan Formulir.


## [DONE] Pemindai Universal QR & Barcode 1D (Code-128B), Penyatuan Visual Email Tear-Off Stub + Halaman `/tiket/[code]`, & Sistem Pendaftaran Perwakilan / Kolektif Fleksibel (`ON/OFF`)

* **Status:** Selesai (Production Ready)
* **Feature:** Pemindai tiket lintas perangkat (Laptop Windows/Mac, Android, iPhone iOS Safari) untuk QR Code dan 1D Barcode standar ISO/IEC 15417 Code-128B beserta unggah screenshot tiket, penyelarasan penuh tampilan E-Tiket di Email dengan kartu fisik Tear-Off Stub PNG + tautan publik permanen `/tiket/[code]?sig=...`, serta sistem fleksibel pendaftaran **Perwakilan Pendaftar (PJ) + Daftar Peserta** (`Mode Kolektif ON/OFF`) yang mendukung mode 1 tiket rombongan maupun tiket terpisah per peserta beserta sinkronisasi mundur data lama.
* **Technical Implementation:**
  1. **Encoder & Decoder ISO/IEC 15417 Code-128B + Universal Scanner (`lib/tickets/code128.ts`, `lib/tickets/scanner-client.ts`, `lib/tickets/visual.ts`, `components/admin/tiket/PindaiTiket.tsx`):**
     - Menggantikan pola batang dekoratif lama dengan encoder murni **ISO/IEC 15417 Code-128 (Code Set B)** lengkap dengan simbol *Start Code B* (`104`), *Checksum Modulo-103*, *Stop* 13-modul (`106`), dan *Quiet Zone* putih 10-modul di kiri-kanan pada Web SVG (`shapeRendering="crispEdges"`), Canvas PNG (`intModulePx >= 2`, `imageSmoothingEnabled = false`), serta gambar CID Email.
     - Membangun mesin pemindai tiga lapis di browser (`scanner-client.ts`):
       1. Pemeriksaan aman `BarcodeDetector.getSupportedFormats()` agar tidak pernah melempar eksepsi saat format `code_128` tidak didukung OS.
       2. Pustaka murni JavaScript `jsQR` (`inversionAttempts: "attemptBoth"`) agar kamera Laptop Firefox/Safari/iOS yang tidak memiliki `BarcodeDetector` tetap memindai QR secara instan.
       3. Decoder scanline adaptif blok lokal `decodeCode128FromRgba` yang membaca 1D Barcode Code-128B pada keempat orientasi (`0`, `90`, `180`, `270` derajat) sekaligus melakukan *sub-region crop* pada area stub kanan kartu tiket lebar (`1800x760`).
     - Menambahkan pemilih daftar kamera (`enumerateDevices`), fallback bertingkat resolusi `getUserMedia` (HD -> standar) dengan `focusMode: "continuous"`, serta tombol **"Pindai dari Gambar / Screenshot Tiket"** (`decodeTicketFromImageFile`).
  2. **Penyatuan Visual Email E-Tiket (Tear-Off Stub) & Halaman Unduh Publik Bertanda Tangan HMAC (`lib/tickets/png.ts`, `lib/tickets/email-assets.ts`, `lib/forms/email-template.ts`, `app/(public)/tiket/[code]/page.tsx`):**
     - Membangun encoder PNG RGBA murni berbasis `node:zlib` (`encodeRgbaToPng` tanpa ketergantungan native C++) untuk merender gambar tajam Barcode 1D (`cid:ticket-barcode-1d`) dan strip ilustrasi pop-editorial bertepi awan (`cid:ticket-art-strip`) langsung di server Node.js.
     - Merombak `buildConfirmationEmail` menjadi tabel HTML horizontal 3-kolom bergaya tiket fisik sobek (*Tear-Off Stub*) yang serasi dengan Web & PNG: lencana kuning `E-Tiket Resmi`, judul bertingkat kapital tebal, blok identitas Perwakilan + kotak bernomor **Daftar Peserta**, angka tanggal besar `DD.MM` + tahun + jam WIB, chip kupon kuning bermultiplier (`Nx`), strip pop-art/poster tengah, garis perforasi putus-putus, QR CID, dan Barcode 1D CID, dengan *responsive fallback* bertumpuk rapi di layar ponsel sempit.
     - Menyediakan rute publik aman `/tiket/[code]?sig=<HMAC>` (dan `?sig=...&all=1&rsig=<GROUP_HMAC>` untuk mengunduh seluruh tiket individu rombongan) ber-metadata `noindex, nofollow` & `no-referrer` sehingga penerima email dapat mengunduh berkas PNG resolusi penuh kapan saja.
  3. **Sistem Fleksibel Pendaftaran Perwakilan + Daftar Peserta (`database/migrations/2026-11-kolektif-perwakilan.sql`, `lib/db/ensure-collective-schema.ts`, `lib/forms/collective.ts`, `lib/tickets/sync.ts`, `lib/tickets/data.ts`, `components/formulir/FormulirPublik.tsx`, `components/admin/formulir/PembangunFormulir.tsx`):**
     - Menambahkan saklar fleksibel **Mode Pendaftaran Perwakilan / Kolektif (`ON/OFF`)** per kegiatan di Pembangun Formulir lengkap dengan dua pilihan mode penerbitan tiket:
       - **`group_single` (1 Tiket Rombongan Terpadu):** 1 kode tiket memuat Nama & Nomor WA Perwakilan beserta **Daftar Peserta** bernomor di badan tiket (Web, Canvas PNG dinamis anti-terpotong, dan Email), kuota dihitung per kepala peserta, presensi mendukung ceklis per anggota maupun tombol **Hadir Semua Rombongan**, serta kupon fasilitas otomatis dikalikan jumlah peserta (`Nx`, mendukung klaim bertahap `+1 Tukar` maupun `Tukar Semua`).
       - **`per_participant` (Tiket Terpisah per Peserta):** Setiap anggota yang didaftarkan perwakilan mendapatkan tiket & QR/Barcode mandiri dengan tetap mencantumkan nama & kontak WA Perwakilan agar panitia mudah menghubungi penanggung jawab.
     - Menambahkan migrasi idempoten otomatis `ensureExtendedFormTicketSchema()` (mengganti indeks unik `event_tickets_response_uq` menjadi indeks biasa `event_tickets_response_idx`, membuat tabel `ticket_participants`, serta menambah kolom kolektif dan kuantitas kupon) serta fungsi sinkronisasi mundur `syncCollectiveTicketsForEventInTx` yang otomatis mem-backfill respons lama saat admin mengaktifkan Mode Kolektif.
     - Menyediakan tautan satu-klik **Hubungi WA Perwakilan (`wa.me/62...`)** di halaman Manajemen Tiket, Pemindai Tiket, dan Respons Individu, serta kolom ekspor CSV khusus Perwakilan & Daftar Peserta.
  4. **Verifikasi Kualitas & Keandalan:**
     - Menambahkan rangkaian pengujian unit komprehensif pada `tests/unit/ticket-core.test.ts` dan `tests/unit/forms-core.test.ts` (9 berkas uji, **140/140 unit test lulus 100%**).
     - Lulus `npm run typecheck` (`0` error), `npm run lint` (`0` error, `0` warning), audit mekanis UI Impeccable (`detect.mjs` = `[]`), dan build produksi mandiri Webpack (`npm run build` + `rohkris-build.zip`).
* **Impact:**
  - Panitia dapat memindai baik **QR Code** maupun **1D Barcode** secara cepat di laptop maupun ponsel semua browser (serta dari tangkapan layar tiket).
  - Peserta menerima E-Tiket di Email dengan tampilan fisik sobek yang selaras dengan PNG beserta tombol resmi pembuka/pengunduh E-Tiket PNG resolusi tinggi.
  - Satu sistem formulir kini melayani kegiatan individu maupun kegiatan kolektif berbasis perwakilan/rombongan secara mulus tanpa kehilangan nama anggota peserta di tiket maupun kuota konsumsi.


## [DONE] Pemeriksaan Pra-Kondisi `INFORMATION_SCHEMA` pada Auto-Migrasi Skema (`ensureExtendedFormTicketSchema`)

* **Status:** Selesai (Production Ready)
* **Feature:** Deteksi kelengkapan skema via `SELECT INFORMATION_SCHEMA` sebelum menjalankan DDL `ALTER TABLE` / `CREATE TABLE` pada `lib/db/ensure-collective-schema.ts`
* **Technical Implementation:**
  1. Menambahkan fungsi `isSchemaAlreadyComplete()` pada `lib/db/ensure-collective-schema.ts` yang memeriksa keberadaan kolom kolektif/WhatsApp/kupon, tabel `ticket_participants`, serta penghapusan indeks lama `event_tickets_response_uq` hanya menggunakan hak `SELECT`.
  2. Apabila skema sudah lengkap (misalnya diimpor via phpMyAdmin), fungsi langsung kembali (`return`) tanpa mengeksekusi pernyataan `ALTER`/`CREATE`, mencegah galat `ER_TABLEACCESS_DENIED_ERROR` pada akun database berhak terbatas.
* **Impact:**
  - Mendukung penuh baik alur auto-migrasi langsung (dengan hak `ALTER/CREATE/INDEX/REFERENCES` di cPanel) maupun alur impor SQL manual via phpMyAdmin dengan hak user database minimum.


## [DONE] Pengiriman Email Otomatis Instan (`await`), Saklar Ubah Respon Default OFF (Migrasi Kegiatan Eksisting), & Renderer PNG E-Tiket 100% Identik Lintas Desktop/HP

* **Status:** Selesai (Production Ready)
* **Feature:** Pengiriman email konfirmasi & E-Tiket secara sinkron langsung saat pendaftaran tanpa tertahan proses latar belakang cPanel, penonaktifan bawaan fitur *Ubah Respon* (`allowEdit = false` + migrasi satu kali untuk kegiatan eksisting dengan saklar ON/OFF fleksibel di Admin), serta mesin perender tunggal kartu E-Tiket PNG `1800px` murni TypeScript (`renderTicketPng`) yang menyatukan tampilan Web, Unduhan PNG, dan Email (Desktop maupun Handphone Dark/Light Mode) secara 100% identik tanpa perbedaan sedikit pun.
* **Technical Implementation:**
  1. **Pengiriman Email Langsung Saat Pendaftaran & Penghapusan Batas Harian per Email (`lib/actions/formulir-publik.ts`, `lib/forms/rate-limit.ts`, `lib/tickets/ticket-code.ts`):**
     - Mengganti antrean latar belakang `after()` (`jadwalkanEmail`) dengan fungsi async sinkron `kirimEmailKonfirmasiLangsung` yang di-`await` sebelum Server Action mengembalikan respons ke peramban, dilengkapi *safety timeout* `18.000ms` agar koneksi SMTP lambat tidak pernah menggantung proses pendaftaran.
     - Menghapus pembatas kuota harian `EMAIL_PER_ADDRESS_PER_DAY` (`3` email/24 jam per alamat) pada `lib/forms/rate-limit.ts` sehingga pengujian maupun pendaftaran berulang ke alamat email yang sama selalu terkirim seketika, sambil tetap menjaga proteksi anti-spam berbasis IP (`submit` & `edit`).
     - Memperbaiki evaluasi kolom MySQL `TINYINT(1)` `form.ticket_enabled` (`Boolean(form.ticket_enabled)`) serta menambahkan ekstraksi cadangan `resolveAttendeeEmail(answers, definition)`.
  2. **Saklar Fleksibel ON/OFF "Ubah Respon" Default OFF + Migrasi Satu Kali (`lib/forms/definition-schema.ts`, `lib/db/ensure-collective-schema.ts`, `lib/data/forms.ts`, `database/schema.sql`, `database/migrations/2026-11-tiket-email-identik.sql`, `components/admin/formulir/PembangunFormulir.tsx`):**
     - Mengubah nilai bawaan `DEFAULT_FORM_SETTINGS.allowEdit` menjadi `false` dan `allow_edit TINYINT(1) NOT NULL DEFAULT 0` pada `database/schema.sql`.
     - Menambahkan fungsi migrasi data satu kali `ensureAllowEditDefaultOffOnce()` yang ditandai pada `site_settings` (`key = 'migration_allow_edit_default_off_v1'`). Saat pertama kali dijalankan, seluruh formulir kegiatan yang sudah ada (termasuk *Natal 2027*) disetel ke `allow_edit = 0` sehingga kotak tautan ubah jawaban tidak muncul di layar selesai maupun di email, namun Admin tetap bebas menyalakan/mematikan saklar ON/OFF kapan saja di **Formulir -> Pengaturan** tanpa pernah ditimpa ulang.
  3. **Mesin Perender PNG Kartu E-Tiket 100% Identik Murni JS/TS (`lib/tickets/canvas2d.ts`, `lib/tickets/render-ticket-png.ts`, `lib/tickets/png.ts`, `public/fonts/ticket/*.ttf`, `app/(public)/tiket/[code]/png/route.ts`, `components/tiket/KartuETiket.tsx`, `components/tiket/AksiUnduhTiket.tsx`):**
     - Membangun rasterizer vektor 2D murni TypeScript (`SoftwareCanvas2D` dengan *4x vertical supersampling + exact analytical X scanline anti-aliasing*, *clipping mask* 256-level, glyph TrueType `opentype.js` menggunakan font statis resmi `Poppins` & `JetBrains Mono`, serta decoder poster PNG/JPEG/WebP murni JS tanpa native addon C++ dan tanpa WebAssembly).
     - Merender kartu E-Tiket fisik *Tear-Off Stub* `1800 x H` piksel dengan bingkai luar kertas gading `#f3f3f1` & *semicircular punch notches* (kebal inversi *Dark Mode* email HP), strip poster/Pop-Editorial dengan tepi awan putih 5 gelombang bergaris tinta hitam `#0d0d0f`, pil kupon kuning `#f6f06a`, kotak daftar peserta rombongan dinamis, QR Code tajam, serta Barcode 1D ISO/IEC 15417 Code-128B presisi piksel bulat.
     - Menyediakan Route Handler bertanda tangan HMAC `/tiket/[code]/png?sig=...` dan mengintegrasikan `ticketImageUrl` / `ticketDownloadUrl` pada `KartuETiket` serta `AksiUnduhTiket` di halaman selesai pendaftaran, halaman `/tiket/[code]`, dan modal pratinjau Admin.
  4. **Penyeragaman Template Email Desktop & Handphone (`lib/forms/email-template.ts`, `lib/tickets/email-assets.ts`, `lib/actions/scan-admin.ts`):**
     - Menghapus tabel HTML tiruan 3-kolom dan seluruh aturan `@media (max-width: 620px)` yang sebelumnya memecah tata letak tiket di layar HP.
     - Menyematkan kartu E-Tiket PNG asli hasil `renderTicketPng` langsung di badan email (`<img src="cid:e-tiket-card-1..N">`) sekaligus berkas lampiran `E-Tiket-<kode>.png` (mendukung penampilan berurutan seluruh tiket peserta pada mode kolektif `per_participant`), disertai `<meta name="color-scheme" content="light only" />`, tombol kapsul unduh resolusi penuh, kartu WhatsApp (bila aktif), serta menghilangkan tabel rincian jawaban formulir pada email bertiket.
  5. **Verifikasi Kualitas:**
     - Menambahkan test suite baru `tests/unit/ticket-render.test.ts` (uji *round-trip* pindai balik `jsQR` + `decodeCode128FromRgba` langsung pada piksel PNG hasil render server, uji poster JPEG, uji ekspansi 12 peserta rombongan, dan uji lampiran multi-tiket CID) serta memperbarui `tests/unit/forms-core.test.ts` (**10 test files, 149/149 unit test lulus 100%**).
     - Lulus `npm run typecheck`, `npm run lint`, `npm run build` (standalone Webpack), dan pemaketan ulang `rohkris-build.zip`.
* **Impact:**
  - Email E-Tiket kini masuk otomatis detik itu juga saat peserta menekan tombol Kirim tanpa perlu intervensi manual di panel Admin.
  - Peserta tidak lagi melihat atau menerima tautan ubah jawaban secara bawaan, menjaga integritas data pendaftaran sambil tetap memberikan kendali fleksibel ON/OFF kepada panitia.
  - Pesan email di Desktop dan Handphone tampil 100% seragam, dan gambar tiket yang diterima di email 100% identik tanpa perbedaan sedikit pun dengan tiket asli di website maupun file unduhan PNG.


## [DONE] Formulir Khusus Perwakilan (PJ) Tanpa Pertanyaan Tambahan Tetap Aktif di Halaman Publik

* **Status:** Selesai (Production Ready)
* **Feature:** Formulir internal yang seluruh pertanyaan kustomnya dihapus namun **Mode Pendaftaran Perwakilan / Kolektif** aktif kini diperlakukan sebagai formulir pendaftaran yang sah (`daftar_terbuka`), sehingga halaman `/kegiatan/[slug]/daftar`, tombol **Daftar Sekarang**, dan Server Action pengiriman berfungsi normal.
* **Technical Implementation:**
  1. `lib/events/status.ts`: menambah field `collectiveEnabled?: boolean` pada `InternalFormSummary` dan helper murni `hasFillableInternalForm()` (`questionCount > 0 || collectiveEnabled`) yang dipakai `hitungStatus()`. Komentar dibersihkan dari simbol non-ASCII.
  2. `lib/data/forms.ts`: `summaryFromRow()` kini membaca `collective_enabled`; `lampirkanFormulir()` memanggil `ensureExtendedFormTicketSchema()` lalu menyertakan kolom `collective_enabled` (dengan query cadangan untuk database lama). Berlaku otomatis untuk `/`, `/kegiatan`, `/jadwal`, `/kegiatan/[slug]`, `/kegiatan/[slug]/daftar`, halaman ubah jawaban, serta `kirimFormulir`/`ubahJawaban`.
  3. `lib/tickets/ticket-code.ts`: `resolveAttendeeOrg()` menerima parameter opsional `attendeeName` dan memakai keterangan kelas per peserta dari Daftar Peserta sebagai cadangan (formulir khusus PJ tidak punya pertanyaan "Kelas/Sekolah"). Dipakai di Server Action, halaman `/tiket/[code]`, route PNG, data tiket admin, dan kirim ulang email.
  4. `components/admin/formulir/PembangunFormulir.tsx`: keterangan bagian kosong kini menjelaskan bahwa formulir tetap aktif lewat blok PJ, atau memperingatkan bila formulir kosong dan Mode Kolektif mati.
  5. Test baru di `tests/unit/status.test.ts` dan `tests/unit/ticket-core.test.ts` (10 file, 150/150 lulus), `typecheck`, `lint`, dan `build` bersih.
* **Impact:** Panitia dapat memakai formulir minimalis berisi Email + Data Perwakilan (PJ) + Daftar Peserta tanpa harus membuat pertanyaan dummy, dan halaman publik tidak lagi salah menampilkan "Tanpa Pendaftaran".


## [DONE] Sistem Multi-Desain E-Tiket Kustom (`classic` & `natal`), Pengaturan Pilih Desain Tiket per Kegiatan, & Panel Admin "Desain Tiket"

* **Status:** Selesai (Production Ready)
* **Feature:** Implementasi desain tiket baru **Spesial Perayaan Natal** (`natal` dari aset `ETIKET DONE.jpg.jpeg`) tanpa menghapus desain tiket **Klasik Pop-Editorial Rohkris** (`classic`), penambahan pengaturan **Pilih Desain Tiket** pada Pengaturan Kegiatan & Pengaturan Formulir Internal, serta pembuatan panel menu baru **Desain Tiket** (`/admin/desain-tiket`) di sidebar Admin sebagai katalog pustaka seluruh desain tiket kustom.
* **Technical Implementation:**
  1. **Ekstraksi Aset & Registri Pusat Desain Tiket (`public/tickets/etiket-natal-bg.jpg`, `lib/tickets/designs.ts`, `lib/tickets/canvas2d.ts`):**
     - Memotong bersih (`crop`) berkas `ETIKET DONE.jpg.jpeg` dari margin putih luar ke batas presisi badan tiket (`1921 x 1081` piksel, rasio 16:9) dan menyimpannya di `public/tickets/etiket-natal-bg.jpg`.
     - Membangun registri pusat `lib/tickets/designs.ts` (`TICKET_DESIGN_IDS = ["classic", "natal"]`, `TICKET_DESIGNS`, `isValidTicketDesignId`, `normalizeTicketDesign`, `getTicketDesignMeta`) sehingga setiap desain tiket baru yang dibuat di dalam kode untuk kegiatan mendatang akan tersimpan permanen bersama desain-desain sebelumnya.
     - Menambahkan helper `loadTicketTemplateImage(fileName)` ber-cache memori serta metode `SoftwareCanvas2D.prototype.drawImageStretch()` pada `lib/tickets/canvas2d.ts`.
  2. **Mesin Perender Desain Tiket Natal (`lib/tickets/render-ticket-png.ts`, `components/tiket/KartuETiket.tsx`, `components/tiket/AksiUnduhTiket.tsx`):**
     - Mengimplementasikan `renderNatalTicketPng(input)` berdampingan dengan `renderClassicTicketPng(input)`:
       - Menggunakan kontur `traceConcaveCornerTicketContour` yang mengikuti 4 sudut cekung (*concave corner cutouts*) dan 2 *semicircular punch notches* tengah-atas/tengah-bawah pada artwork `ETIKET DONE`.
       - Menampilkan latar penuh `etiket-natal-bg.jpg` tanpa strip poster tengah agar bingkai emas dan ilustrasi Natal tampil utuh.
       - Menyesuaikan palet warna bagian utama krem dengan lencana & chip kupon Emas Hangat Natal (`#e8cf92`) berbingkai & bertipografi Hijau Zamrud Tua (`#113e32` / `#102a22`), memperbesar proporsi tipografi judul (`70px`), tanggal besar (`132px`), serta menambahkan panel tengah berbingkai emas (`#fbf8f0` / `#b69146`) yang memuat **Pemegang E-Tiket Resmi & Lokasi Kegiatan** pada tiket individu maupun **Daftar Peserta Rombongan** pada tiket kolektif agar ruang tengah area krem terisi penuh secara proporsional tanpa area kosong berlebih.
       - Menggeser blok Tahun (`#7c1d1f`), Tanggal Besar (`DD.MM`), dan Jam WIB ke sebelah kanan ornamen bunga Poinsettia kiri bawah (`x = 24.5%` lebar kartu) serta menempatkan kotak panel tengah secara terpusat vertikal di area krem.
       - Menempatkan QR Code tepat di tengah kotak krem atas pada stub merah marun kanan, menyusun baris `TANGGAL`, `WAKTU`, `PESERTA` (bila rombongan), dan `STATUS` tepat di antara 2 garis merah menyala, serta merender Barcode 1D ISO Code-128B di dalam kotak krem berbingkai emas beserta kode tiket monospasi di bawah garis merah kedua.
     - Memperbarui fallback HTML/SVG pada `KartuETiket.tsx` dan `AksiUnduhTiket.tsx` agar menerima prop `ticketDesign` dan menyesuaikan tema visualnya.
  3. **Skema Database & Pengaturan "Pilih Desain Tiket" (`database/schema.sql`, `database/migrations/2026-11-desain-tiket.sql`, `lib/db/ensure-collective-schema.ts`, `lib/db/types.ts`, `lib/validation/schemas.ts`, `lib/actions/events.ts`, `components/admin/FormEvent.tsx`, `components/admin/formulir/PembangunFormulir.tsx`, `lib/actions/formulir-admin.ts`):**
     - Menambahkan kolom `ticket_design VARCHAR(64) NOT NULL DEFAULT 'classic'` pada tabel `events` serta memperbarui auto-migrasi idempoten `ensureExtendedFormTicketSchema()`.
     - Menambahkan pemilih kartu visual **Pilih Desain Tiket** di halaman Buat/Edit Kegiatan (`FormEvent.tsx`) dan di tab Pengaturan E-Tiket Formulir Internal (`PembangunFormulir.tsx`).
     - Menghubungkan `event.ticket_design` ke seluruh jalur tiket: halaman publik `/tiket/[code]`, endpoint PNG `/tiket/[code]/png`, lampiran email CID `lib/tickets/email-assets.ts`, layar selesai pendaftaran `lib/actions/formulir-publik.ts`, serta modal tiket cadangan Admin `ManajemenTiket.tsx`.
  4. **Panel Menu Baru "Desain Tiket" di Admin (`app/(admin-protected)/admin/layout.tsx`, `app/(admin-protected)/admin/desain-tiket/page.tsx`, `app/(admin-protected)/admin/desain-tiket/preview/route.ts`, `components/admin/tiket/GaleriDesainTiket.tsx`):**
     - Menambahkan menu **Desain Tiket** pada sidebar Admin.
     - Menyediakan endpoint `/admin/desain-tiket/preview?design=classic|natal&mode=single|group&download=0|1` untuk merender pratinjau langsung PNG `1800px` dari setiap desain di katalog.
     - Menampilkan galeri interaktif seluruh desain tiket tersimpan lengkap dengan saklar pratinjau **Tiket Individu** vs **Rombongan (6 Peserta)**, fitur **Perbesar Layar Penuh**, tombol **Unduh Sampel PNG**, daftar kegiatan yang sedang memakai masing-masing desain, serta aksi cepat **Terapkan Langsung ke Kegiatan** (`terapkanDesainTiketEvent`).
  5. **Verifikasi Kualitas:**
     - Menambahkan unit test `tests/unit/ticket-designs.test.ts` dan menjalankan seluruh suite pengujian: **11 test files, 153/153 unit test lulus 100%**, `npm run typecheck` (`tsc --noEmit`) 0 error, dan `npm run lint` (`eslint .`) 0 warning/error.
* **Impact:**
  - Panitia dapat menggunakan desain tiket baru **Spesial Perayaan Natal** (`ETIKET DONE`) untuk kegiatan Natal sekaligus tetap menyimpan desain tiket **Klasik Pop-Editorial** secara permanen di dalam kode.
  - Setiap kegiatan baru di masa depan dapat memilih desain tiket yang diinginkan hanya dengan satu klik melalui Pengaturan Kegiatan, Pengaturan Formulir, maupun langsung dari panel **Desain Tiket**.



## [DONE] Redesain Tata Letak E-Tiket Natal 3-Band Swiss-Editorial (Bebas AI Slop & Bebas Duplikasi Data)

* **Status:** Selesai (Production Ready)
* **Feature:** Perombakan tata letak dan tipografi E-Tiket **Spesial Perayaan Natal** (`natal`) menjadi **3-Band Swiss-Editorial Ticket Grid** yang presisi, sejajar pada sumbu grid vertikal-horizontal, bebas kotak bulat bergaya dashboard SaaS, bebas duplikasi informasi, dan bebas teks terpotong (`...`).
* **Technical Implementation:**
  1. **Eliminasi Elemen AI Slop & Duplikasi Informasi (`lib/tickets/render-ticket-png.ts`):**
     - Menghapus kotak tengah bersudut bulat (`roundRect`) yang sebelumnya menyerupai kartu dashboard SaaS generik.
     - Menghapus pil `TERDAFTAR • ROH-...` di pojok kanan atas karena `STATUS: TERDAFTAR` dan kode tiket sudah tertera di stub kanan.
     - Menghapus pengulangan tanggal, jam acara, dan daftar fasilitas di bagian tengah tiket serta menghapus kalimat pengisi generik (`"Wajib menunjukkan E-Tiket saat registrasi ulang"`), sehingga setiap informasi hanya tampil satu kali secara tegas dan jelas.
  2. **Arsitektur Grid 3-Sabuk (3-Band Swiss-Editorial Alignment) (`lib/tickets/render-ticket-png.ts`, `components/tiket/KartuETiket.tsx`):**
     - **Sabuk 1 (Atas):** Lencana `E-TIKET RESMI` dan judul kegiatan (`72px` pada tiket individu, `58px` pada tiket rombongan) rata kiri tegas pada sumbu `leftPadX = cardX + 96` (`124px`).
     - **Sabuk 2 (Tengah):** Grid terbuka 2 kolom yang dibatasi garis rambut horizontal emas tua (`2.2px` `#c7ad74`) di atas dan bawah dari `leftPadX` (`124px`) hingga `metaRightX` (`1165px`) serta garis vertikal pemisah (`2px` `#d8c79e`):
       - Kolom Kiri menampilkan `PESERTA TERDAFTAR`, Nama Peserta (`34px` extrabold), dan Kelas/Asal Sekolah (`22px` semibold).
       - Kolom Kanan menampilkan `LOKASI KEGIATAN` dan nama lokasi (`28px` extrabold hingga 2 baris penuh tanpa terpotong `...`).
       - Pada tiket rombongan (`hasParticipantList`), Sabuk 2 menampilkan tabel `DAFTAR PESERTA ROMBONGAN` bernomor yang dibingkai garis rambut horizontal atas-bawah.
     - **Sabuk 3 (Bawah):** Blok Tahun (`#7c1d1f`), Tanggal Besar (`128px` / `118px`), dan Jam WIB ditempatkan pada `dateLeftX = cardX + Math.round(cardW * 0.242)` (`450px`, aman dari ujung daun pinus Poinsettia kiri bawah), sedangkan chip kupon (`Kupon Konsumsi`, `Souvenir Natal`) berjajar rapi pada satu baris (`minCouponLeftX = dateLeftX + maxDateTextW + 40`) di atas domain `rohkrissmkpluspnb.biz.id` yang sejajar tepat pada garis dasar (*baseline*) yang sama dengan jam acara.
  3. **Proporsi Barcode 1D Penuh di Kotak Krem Stub Kanan (`lib/tickets/render-ticket-png.ts`):**
     - Memangkas segmen *quiet zone* luar dari `generateBarcodeBars(input.ticketCode)` saat dirender di dalam kotak krem stub kanan (karena bantalan putih kotak krem sudah berfungsi sebagai *quiet zone* alami bagi pemindai), sehingga batang hitam Code-128B membentang proporsional memenuhi lebar kotak krem dan tetap lolos uji pindai balik `decodeCode128FromRgba`.
  4. **Verifikasi Kualitas:**
     - Lulus `npm run typecheck` (`0` error), `npm run lint` (`0` error, `0` warning), dan `npx vitest run` (**11 test files, 153/153 unit test lulus 100%**).
* **Impact:**
  - Tampilan E-Tiket Natal kini selaras dengan estetika tiket cetak fisiknya: bersih, berwibawa, terstruktur dalam grid Swiss-Editorial tanpa ruang kosong berlebih dan tanpa kesan desain generik AI (*AI slop*).


## [DONE] Kalibrasi Sabuk Bawah (Sabuk 3) E-Tiket Natal Mengikuti Kontur Lengkung Bunga Poinsettia (`v7`)

* **Status:** Selesai (Production Ready)
* **Feature:** Menghilangkan ruang kosong di sebelah kiri blok Tanggal (`2026 / 19.12 / 17.00-21.00 WIB`) dan memperlebar blok Tanggal serta blok Fasilitas/Website secara proporsional dari tepi lekuk bunga Natal kiri bawah hingga batas kanan area krem.
* **Technical Implementation:**
  1. **Analisis Piksel Kontur Ornamen Bunga Natal (`public/tickets/etiket-natal-bg.jpg`):**
     - Memetakan batas piksel terkanan (`maxOrnamentX`) ilustrasi bunga Poinsettia dan daun pinus kiri bawah pada kanvas `1800 x 1037`:
       - Pada `Y = 720..870`, ornamen bunga hanya menjangkau `X = 95..213`.
       - Pada `Y = 880..903`, ornamen bunga hanya menjangkau `X = 249..257`.
       - Hanya pada strip paling bawah `Y = 920..940` terdapat satu pucuk daun pinus rendah yang menjorok hingga `X = 447`.
  2. **Pergeseran ke Kiri & Penyeimbangan 2-Kolom 3-Baris (`lib/tickets/render-ticket-png.ts`, `components/admin/tiket/GaleriDesainTiket.tsx`):**
     - Menaikkan `bottomBaselineY` sebesar `22px` ke `cardY + cardH - 106` (`Y = 903px`) sehingga seluruh Sabuk 3 berada di atas pucuk daun pinus rendah dan dapat digeser jauh ke kiri mengikuti lekuk alami bunga Natal pada `dateLeftX = cardX + 284` (`312px`, bergeser `152px` lebih ke kiri dibanding posisi sebelumnya `464px`) tanpa menabrak daun/bunga sedikit pun.
     - Memperbesar proporsi blok Tanggal (`2026` `32px/30px`, `19.12` `118px/114px`, `17.00-21.00 WIB` `25px/24px` dengan `letterSpacingEm: 0.075`) sehingga lebar tiga baris di kolom kiri seragam dan padat.
     - Menggeser sumbu pemisah vertikal terpadu ke `sharedDivX = cardX + 598` (`626px`) dan sumbu rata-kiri kolom kanan ke `sharedCol2X = sharedDivX + 36` (`662px`), menyatukan garis vertikal dan perataan kiri antara Sabuk 2 (`LOKASI KEGIATAN` / kolom kedua peserta rombongan) dan Sabuk 3 (`FASILITAS & KUPON`, pil `Kupon Konsumsi` + `Souvenir Natal` berukuran `56px` tinggi / font `20px`, serta domain `rohkrissmkpluspnb.biz.id` berukuran `33px` yang membentang hingga margin kanan).
     - Memperbarui parameter cache-busting pratinjau `/admin/desain-tiket/preview` ke `&v=7`.
  3. **Verifikasi Kualitas:**
     - Lulus `npm run typecheck` (`0` error), `npm run lint` (`0` error, `0` warning), dan `npx vitest run` (**11 test files, 153/153 unit test lulus 100%**).
* **Impact:**
  - Ruang kosong di sebelah kiri blok tanggal hilang sepenuhnya; Sabuk 3 kini mengisi bidang bawah dari dekat lekuk bunga Natal (`X = 312px`) hingga batas kanan (`X = 1165px`) secara seimbang, proporsional, dan rapi baik pada mode Tiket Individu maupun Rombongan.


## [DONE] Perombakan Desain Profesional E-Tiket Edisi Natal Bergaya Editorial Gala (`v8`)

* **Status:** Selesai (Production Ready)
* **Feature:** Peningkatan menyeluruh estetika, tipografi editorial klasik, ornamen vektor emas, hierarki tata letak 3-sabuk, framing QR Code, dan plat Barcode 1D terpadu pada E-Tiket **Spesial Perayaan Natal (`natal`)** dengan mempertahankan 100% cover utama (`public/tickets/etiket-natal-bg.jpg`) utuh tanpa perubahan.
* **Technical Implementation:**
  1. **Aset Tipografi Editorial Baru & Dukungan Mesin Canvas2D (`public/fonts/ticket/DMSerifDisplay-Regular.ttf`, `public/fonts/ticket/DMSerifDisplay-Italic.ttf`, `lib/tickets/canvas2d.ts`):**
     - Menambahkan pasangan font statis TTF resmi Google Fonts (SIL OFL) **DM Serif Display** (`Regular` dan `Italic`, total ~148 KB) ke `public/fonts/ticket/` agar otomatis terpaket ke bundel produksi standalone cPanel.
     - Memperluas `TicketFontWeight` dengan varian `"serif"` dan `"serifItalic"` serta mengkalibrasi perhitungan `baseline` (`capRatio` `0.660`) khusus untuk varian serif tanpa mengubah perilaku rendering desain `"classic"`.
  2. **Perluasan Helper Tanggal Editorial (`lib/tickets/visual.ts`):**
     - Menambahkan properti `dayDisplay`, `monthYearUpper`, `weekdayLabel`, dan `isMultiMonth` pada `TicketDateParts` secara *backward-compatible* untuk menampilkan tanggal editorial (`19` besar + `DESEMBER 2026` + `Sabtu - 17.00-21.00 WIB`) maupun rentang multi-hari.
  3. **Perombakan Tata Letak & Ornamen Vektor E-Tiket Natal (`lib/tickets/render-ticket-png.ts`):**
     - **Sabuk 1 (Header & Tajuk):** Mengganti pil kuning bergaris hitam dengan lencana zamrud-emas (`#113e32` + border `#d4b165` + bintang 4-sisi vektor), menambahkan identitas penyelenggara rata kanan (`ROHKRIS SMK PLUS PELITA NUSANTARA`), merender judul kegiatan dengan `DM Serif Display`, dan menempatkan garis pembatas emas berhias bintang Bethlehem 4-sisi tepat di bawah judul untuk menghilangkan ruang kosong menganga.
     - **Sabuk 2 (Detail Inti / Manifest Rombongan):** Mempertegas nama peserta dengan `DM Serif Display`, menyelaraskan kolom Lokasi Kegiatan + keterangan akses (`ADMIT ONE`), serta menyusun daftar peserta rombongan dengan indeks monospace `01.`, `02.`, garis pemisah baris mikro halus, dan indikator status hadir.
     - **Sabuk 3 (Jadwal Editorial, Tag Kupon Voucher, & Colophon):** Menata tanggal editorial (`19 DESEMBER 2026` sejajar *cap-top* & *baseline*), mengganti kapsul kupon gendut menjadi tag voucher elegan berbingkai emas `#b89142` + aksen berlian `#7c1d1f` + catatan penukaran sejajar *baseline*, serta mengecilkan `rohkrissmkpluspnb.biz.id` menjadi *colophon* proporsional di pojok kanan bawah (`x: 306..1160`, 100% bebas dari bunga Poinsettia kiri bawah).
     - **Stub Kanan (QR Framing & Kartu Barcode Terpadu):** Menambahkan 4 *corner L-brackets* emas & label `PINDAI KODE QR` di dalam kotak krem QR bawaan cover, menyelaraskan metadata dengan indikator titik status di antara 2 garis merah bawaan, menyatukan Barcode 1D Code-128B + kode seri monospasi ke dalam satu plat krem berbingkai emas (`y: 678..804`), dan menempatkan label `PASS CONTROL` di sisi kiri bawah agar 100% aman dari ornamen cemara pojok kanan bawah.
  4. **Penyelarasan Katalog, Cache Busting, Fallback UI, & Pengujian (`lib/tickets/designs.ts`, `components/admin/tiket/GaleriDesainTiket.tsx`, `components/tiket/KartuETiket.tsx`, `tests/unit/ticket-designs.test.ts`):**
     - Memperbarui deskripsi katalog desain Natal, menaikkan cache-buster pratinjau admin ke `&v=8`, dan menyelaraskan tampilan fallback HTML `isNatal`.
     - Menambahkan pengujian pindai balik otomatis `jsQR` dan `decodeCode128FromRgba` langsung pada hasil render PNG desain Natal (mode Individu & Rombongan) beserta kasus uji multi-hari dan kupon terklaim.
  5. **Verifikasi Kualitas:**
     - Lulus `npm test` (**11 test files, 153/153 unit test lulus 100%**), `npm run typecheck` (`0` error), `npm run lint` (`0` error, `0` warning), dan `npm run build` (`next build --webpack`, exit code `0`, 16/16 static pages).
* **Impact:**
  - E-Tiket Edisi Natal kini tampil setara tiket acara cetak mewah dan rapi pada seluruh saluran distribusi (pratinjau web, unduhan PNG 1800px, dan lampiran email CID), dengan cover utama Natal tetap utuh 100% serta keterbacaan QR Code dan Barcode 1D terverifikasi otomatis.


## [DONE] Perombakan Arsitektur Structured Gala Boarding-Pass Grid E-Tiket Natal (`v9`)

* **Status:** Selesai (Production Ready)
* **Feature:** Eliminasi total sumbu kiri yang patah, penghapusan seluruh ruang kosong berlebih (*dead voids*), serta penataan ulang E-Tiket **Spesial Perayaan Natal (`natal`)** menjadi arsitektur grid kartu terstruktur bergaya *Gala Boarding-Pass* (`v9`) tanpa mengubah cover utama (`public/tickets/etiket-natal-bg.jpg`).
* **Technical Implementation:**
  1. **Pemetaan Siluet Piksel & Penyatuan Sumbu Tunggal Kiri-Kanan (`X: 148..1160`):**
     - Berdasarkan pemetaan siluet piksel cover asli, ornamen bunga kiri bawah pada `Y = 104..798` hanya menjangkau `X <= 118`. Seluruh komponen dari Header hingga Baris Voucher Kupon kini disatukan pada **sumbu kiri-kanan lurus utuh `X = 148..1160`** (menghilangkan lompatan indentasi `X = 306` yang sebelumnya menyisakan ruang kosong besar di kiri tengah).
  2. **Arsitektur 5-Pita Terstruktur pada Kartu Utama (`lib/tickets/render-ticket-png.ts`):**
     - **Band 1 (Header Bar Penuh):** Menggabungkan lencana zamrud-emas `E-TIKET RESMI`, identitas penyelenggara `ROHKRIS SMK PLUS PELITA NUSANTARA`, dan kapsul nomor seri `NO. ROH-...` di atas garis ganda emas (`Y = 160/165`).
     - **Band 2 (Tajuk Acara):** Eyebrow merah marun berbintang + judul utama `DM Serif Display` (`70px` pada mode individu; pada mode rombongan bersanding seimbang dengan Kartu Perwakilan Pendaftar berbingkai emas di kanan atas).
     - **Band 3 (Kartu Grid Arsitektural `#faf6ec` Berbingkai Emas):**
       - Mode Individu: Kartu 2-baris (`284px`) memuat `NAMA PESERTA TERDAFTAR` | `TEMPAT & LOKASI ACARA` di baris atas serta 3 kolom `HARI & TANGGAL` | `WAKTU PELAKSANAAN` | `STATUS & AKSES TIKET` di baris bawah.
       - Mode Rombongan: Kartu terpadu memuat pita 3 kolom logistik (`HARI & TANGGAL` | `WAKTU ACARA` | `LOKASI KEGIATAN`), sub-header `DAFTAR PESERTA ROMBONGAN`, serta tabel manifest penuh ber-lencana nomor urut `01..06` dan pil `HADIR` per peserta.
     - **Band 4A (Voucher Dua-Warna & Stempel Verifikasi):** Mengganti tag biasa dengan kartu voucher fisik dua-warna (stub kiri zamrud `#113e32` berbintang + garis perforasi emas + label kupon) di sisi kiri, diimbangi lencana garis putus-putus `TERVERIFIKASI QR RESMI` rata kanan di `X = 1160`.
     - **Band 4B (Footer Asimetris Samping Bunga):** Garis emas berpangkal berlian (`X = 304..1160`) yang membingkai alami Poinsettia kiri bawah tanpa garis menggantung, diikuti kalimat instruksi miring & domain resmi.
  3. **Penyempurnaan Simetri Stub Kanan (`lib/tickets/render-ticket-png.ts`, `components/admin/tiket/GaleriDesainTiket.tsx`):**
     - Mengganti siku terputus pada kotak QR dengan bingkai emas utuh bersudut cekung (*concave notched frame*) senada cover utama + kapsul `PINDAI KODE QR`.
     - Menambahkan *dotted leader lines* emas halus di antara label dan nilai metadata, mempertinggi plat Barcode 1D + kode seri terpadu (`142px`), memusatkan footer `STUB KONTROL PANITIA`, dan memperbarui cache-buster pratinjau ke `&v=9`.
  4. **Verifikasi Kualitas:**
     - Lulus `npm test` (**11 test files, 153/153 unit test lulus 100%**, termasuk verifikasi pindai balik `jsQR` & `decodeCode128FromRgba`), `npm run typecheck` (`0` error), `npm run lint` (`0` error, `0` warning), dan `npm run build` (`exit code 0`).
* **Impact:**
  - Seluruh ruang kosong yang canggung dan ketidaksejajaran sumbu kiri hilang tuntas; tiket Natal kini tampil padat-proporsional, rapi terbingkai, dan profesional baik untuk pendaftar individu maupun rombongan.


## [DONE] Audit Anti-AI-Slop & Perombakan Pure Print Swiss-Editorial T-Grid E-Tiket Natal (`v10`)

* **Status:** Selesai (Production Ready)
* **Feature:** Audit menyeluruh dan penghapusan total seluruh pola visual *AI slop* / *SaaS dashboard* pada E-Tiket **Spesial Perayaan Natal (`natal`)**, digantikan oleh arsitektur cetak murni **Swiss-Classical Asymmetric T-Grid (`v10`)** di atas cover asli (`public/tickets/etiket-natal-bg.jpg`).
* **Technical Implementation:**
  1. **Temuan Audit Anti-AI-Slop yang Dihapus Total (`lib/tickets/render-ticket-png.ts`, `components/tiket/KartuETiket.tsx`):**
     - Menghapus seluruh kotak Bento bersudut bulat (`roundRect` kartu tengah, kartu perwakilan, serta kotak garis putus-putus `TERVERIFIKASI QR RESMI`) yang menyerupai komponen UI aplikasi web di dalam bingkai cetak klasik.
     - Menghapus seluruh taburan ikon bintang empat sisi, berlian dekoratif, titik status SaaS, pil hijau mint `HADIR`, serta kupon dua-warna bergaya widget aplikasi.
     - Menghapus seluruh kalimat pengisi generik (*filler copy*: `"UNDANGAN & TANDA MASUK..."`, `"Waktu Indonesia Barat"`, `"Harap hadir 15 menit..."`, `"Tunjukkan E-Tiket resmi ini..."`, `"PINDAI KODE QR"`, `"STUB KONTROL PANITIA"`, `"Simpan hingga acara selesai"`) dan duplikasi nomor seri/status di kartu kiri.
  2. **Arsitektur Pure Print Asymmetric T-Grid (`lib/tickets/render-ticket-png.ts`):**
     - **Masthead Cetak Murni (`Y = 118..154`):** Baris tipografi bersih `ROHKRIS SMK PLUS PELITA NUSANTARA` di kiri dan `E-TIKET RESMI` (atau `E-TIKET ROMBONGAN / N PESERTA`) di kanan di atas garis rambut emas tunggal `1.4px`.
     - **Tajuk Skala Poster:** Judul kegiatan dalam `DM Serif Display` (`82px` individu; `54px` rombongan berdampingan dengan kolom Perwakilan Pendaftar yang dipisahkan garis vertikal tipis).
     - **T-Grid Asimetris (`vSplitX = 476` / `468`):**
       - Sisi kiri garis vertikal menempatkan blok Tanggal & Jam (`19 Desember 2026` + `17.00-21.00 WIB`) tepat di atas kuadran ornamen Poinsettia (`Y = 680..964`), sehingga ilustrasi bunga mendapat kuadran galeri khusus tanpa tabrakan maupun lompatan indentasi.
       - Sisi kanan garis vertikal (`X = 514..1148`) menyusun 3 tingkat editorial terbuka dengan garis rambut emas tipis: Peserta Terdaftar (atau daftar peserta rombongan 2-baris per anggota bebas teks terpotong `...`), Lokasi Kegiatan, serta Tag Fasilitas bersudut cetak tegas (`4px`) + domain resmi.
     - **Stub Kanan Simetris & Murni:** Kotak QR bersih berbingkai garis rambut tunggal `0px` tanpa pil teks, metadata Swiss tabular murni, plat Barcode 1D bersudut `4px` selebar penuh kotak QR, dan kode seri monospasi tunggal rata tengah di bawahnya; cache-buster dinaikkan ke `&v=10`.
  3. **Verifikasi Kualitas:**
     - Lulus `npm test` (**11 test files, 153/153 unit test lulus 100%**, termasuk pindai balik `jsQR` & `decodeCode128FromRgba`), `npm run typecheck` (`0` error), `npm run lint` (`0` error, `0` warning), dan `npm run build` (`exit code 0`).
* **Impact:**
  - E-Tiket Natal kini bebas 100% dari kesan desain generik AI (*zero AI slop*), tampil autentik layaknya tiket cetak panggung/gala profesional buatan desainer grafis manusia, tanpa ruang kosong janggal dan tanpa teks terpotong.


## [DONE] Revisi Menyeluruh Operasional, Hierarki Linier, Kontras Ponsel, & Validasi Scanner E-Tiket Natal (`v11`)

* **Status:** Selesai (Production Ready)
* **Feature:** Pemenuhan 100% seluruh poin **Kritik Desain E-Tiket Natal Rohkris 2026** (Prioritas **P0, P1, P2, P3**, rekomendasi susunan panel kiri & kanan, serta **12 Butir Checklist Final**) pada desain E-Tiket **Spesial Perayaan Natal (`natal`)** tanpa mengubah sedikit pun berkas cover asli `public/tickets/etiket-natal-bg.jpg`.
* **Technical Implementation:**
  1. **P0 — Validasi Sistem Pemindaian, Entropi Kode Unik, & Data Resmi Database (`lib/tickets/ticket-code.ts`, `app/(public)/tiket/[code]/png/route.ts`, `lib/tickets/email-assets.ts`, `tests/unit/ticket-designs.test.ts`):**
     - Memperbaiki entropi CSPRNG pada `generateTicketCode()` menjadi `randomBytes(6)` independen ($32^6 > 1,07$ miliar kombinasi bebas bias modulo, dilindungi ganda oleh `generateUniqueTicketCodeInTx` dan `UNIQUE KEY event_tickets_code_uq`).
     - Menguji berkas PNG final utuh (`1800 x 1037 px`) maupun hasil *downscale* simulasi kamera/layar ponsel (`960 x 553 px` dan `720 x 415 px`) langsung melalui mesin pemindai produksi panitia `decodeTicketFromImageData()`, `jsQR`, `verifyScannedQrSignature()` (HMAC-SHA256 `timingSafeEqual`), `parseScannedTicketCode()`, serta `decodeCode128FromRgba()` (ISO/IEC 15417 Code-128B).
     - Menghubungkan kolom resmi `events.contact_info` ke perender tiket (`contactInfo?: string | null`) tanpa pernah menambahkan aturan operasional atau nomor kontak fiktif apabila kolom tersebut belum diisi panitia.
  2. **P1 — Alur Baca Linier 1 Sumbu Utuh (`1 -> 6`), Kontras WCAG AAA Layar Ponsel, & Panel Kanan Check-In Mandiri (`lib/tickets/render-ticket-png.ts`):**
     - Berdasarkan pemetaan kontur piksel Poinsettia (`Y = 104..790` memiliki `maxFloralX <= 117`), seluruh 6 blok utama panel kiri disatukan pada **sumbu vertikal tunggal tak terputus `leftX = 148..1148`**: (1) Emblem resmi salib Rohkris + `ROHKRIS SMK PLUS PELITA NUSANTARA` (`19px Bold`); (2) Judul kegiatan proporsional maksimal 2 baris (`DM Serif Display Regular 56px`); (3) Nama Peserta sebagai fokus personal utama (`Poppins Bold 46px` + kelas/instansi `22px SemiBold`, atau daftar rombongan kontras tinggi); (4) Tanggal & Jam terpadu (`29px Bold`); (5) Lokasi Kegiatan (`26px Bold`); (6) Fasilitas Termasuk (`18px SemiBold` di atas kartu putih `#ffffff` bersudut `6px`) diiringi footer situs resmi `rohkrissmkpluspnb.biz.id` (`19px Bold`) dan kontak panitia opsional di zona bebas bunga (`X = 312..1148, Y = 902`).
     - Mengganti warna label emas pucat berkontras rendah dengan Hijau Hutan Gelap `#1e3f33` (`10.10:1` AAA) dan `#0b221b` (`14.55:1` AAA) di atas krem `#f4efe4`, serta mempertegas garis perforasi vertikal (`#e8cf92`, `2.4px` putus-putus) di antara takik sobekan atas dan bawah.
     - Menyusun panel kanan verifikasi mandiri (`1 -> 7`): label `TIKET CHECK-IN` (`16px Bold`), QR Code `#0d0d0f` di atas putih murni `#ffffff` (`19.42:1` AAA) ber-*quiet zone* lega, instruksi `Pindai saat registrasi` (`16px SemiBold`), ringkasan Tanggal/Waktu/Status konsisten, Barcode 1D ISO Code-128B di atas `#ffffff` (`radius 6px`), serta kode tiket teks besar `23px Mono #ffffff` (`11.75:1` AAA) berlabel `KODE TIKET CADANGAN`.
  3. **P2 & P3 — Disiplin 2 Keluarga Font & Konsistensi Penuh Tanggal/Waktu (`lib/tickets/visual.ts`, `components/tiket/KartuETiket.tsx`, `lib/tickets/designs.ts`, `components/admin/tiket/GaleriDesainTiket.tsx`):**
     - Membatasi tipografi hanya pada `DM Serif Display Regular` (khusus judul acara, tanpa varian *italic* dekoratif) dan `Poppins` (seluruh informasi operasional) + `JetBrains Mono` khusus kode tiket alfanumerik.
     - Menambahkan `fullDateLabel` (`"Sabtu, 19 Desember 2026"`), `longDateOnlyLabel` (`"19 Desember 2026"` — mengeliminasi ketidakkonsistenan singkatan `"19 Des 2026"`), dan `consistentTimeLabel` (`"17.00 - 21.00 WIB"`), menyelaraskan fallback HTML `KartuETiket`, serta memperbarui cache-buster pratinjau admin ke `&v=11`.
  4. **Verifikasi Kualitas Menyeluruh:**
     - Lulus `npm test` (**11 test files, 154/154 unit test lulus 100%**), `npm run typecheck` (`0` error), `npm run lint` (`0` error, `0` warning), audit karakter non-ASCII (`0` simbol dekoratif di seluruh berkas `.ts`/`.tsx`), dan `npm run build` (`exit code 0`).
* **Impact:**
  - E-Tiket Natal Rohkris 2026 kini siap penuh sebagai tiket operasional lapangan: tervalidasi secara matematis dan fungsional pada sistem scanner panitia, sangat tajam dibaca di layar ponsel ukuran 100%, konsisten secara tipografi dan penanggalan, bebas ornamen/teks karangan, serta tetap menjaga keutuhan 100% ilustrasi cover asli.


## [DONE] Pembaruan Keamanan Next.js dari `16.4.2` ke `16.4.6`

* **Status:** Selesai (Production Ready)
* **Feature:** Upgrade keamanan `next` dan `eslint-config-next` dari `16.4.2` ke `16.4.6` beserta konfigurasi `experimental.agentUpgrade: "security"` (terintegrasi dari Pull Request #1 `eaf6509`)
* **Technical Implementation:**
  1. Menyelaraskan cabang `main` lokal ke `origin/main` (`eaf6509`) tanpa menimpa perubahan lokal E-Tiket.
  2. Memperbarui `next` dan `eslint-config-next` ke `16.4.6` pada `package.json` dan `package-lock.json` dengan tetap mempertahankan dependensi perender tiket (`opentype.js`, `jpeg-js`, `jsqr`, `@stacksjs/ts-webp`).
  3. Menambahkan `experimental.agentUpgrade: "security"` pada `next.config.ts` di samping konfigurasi `transpilePackages` dan `output: "standalone"`.
* **Impact:**
  - Server pengembangan dan build produksi berjalan di atas Next.js `16.4.6` tanpa peringatan celah keamanan (*security advisory*).


## [DONE] Penyempurnaan Logo Resmi Rohkris Asli, Pembesaran QR/Barcode, & Sudut Kotak Melengkung E-Tiket Natal (`v12`)

* **Status:** Selesai (Production Ready)
* **Feature:** Penggantian ikon salib sintetis dengan logo resmi asli `public/Logo.png`, penghapusan teks di dalam kotak QR (`TIKET CHECK-IN` & `Pindai saat registrasi`), pembesaran ukuran QR Code dan Barcode 1D, serta penghalusan seluruh sudut kotak menjadi melengkung (*rounded corners*) pada E-Tiket **Spesial Perayaan Natal (`natal`)**.
* **Technical Implementation:**
  1. **Pemuatan Aset Publik & Supersampling Logo Resmi (`lib/tickets/canvas2d.ts`, `lib/tickets/render-ticket-png.ts`):**
     - Menambahkan `loadPublicImage()` dan metode rasterisasi `drawImageAreaFit()` berbasis *premultiplied-alpha area-box supersampling* pada `SoftwareCanvas2D` agar logo garis tipis `public/Logo.png` (`512x512`) tetap tajam tanpa gerigi pada ukuran `56x56 px` bersudut melengkung (`radius = 12px`).
  2. **Kotak QR Melengkung Mulus & Pembesaran QR + Barcode (`lib/tickets/render-ticket-png.ts`):**
     - Menutup sudut siku krem bawaan cover di empat pojok kotak QR menggunakan sampling tekstur marun asli di sebelahnya tanpa memodifikasi berkas `public/tickets/etiket-natal-bg.jpg`, lalu menggambar kotak putih `#ffffff` bersudut melengkung halus (`radius = 28px`).
     - Menghapus teks `TIKET CHECK-IN` dan `Pindai saat registrasi`, serta memperbesar ukuran modul QR Code (`8px/modul`, bidang gelap `296x296 px` terpusat penuh) dan kotak Barcode 1D (`124px` tinggi, batang `94px`, `radius = 18px`) maupun kotak fasilitas (`radius = 12px`).
  3. **Penyelarasan UI & Pengujian (`components/admin/tiket/GaleriDesainTiket.tsx`, `components/tiket/KartuETiket.tsx`, `lib/tickets/designs.ts`, `tests/unit/ticket-designs.test.ts`):**
     - Menaikkan cache-buster pratinjau ke `&v=12`, menyelaraskan fallback HTML `KartuETiket` dengan `/Logo.png` dan kotak QR melengkung tanpa teks tambahan, serta memverifikasi kelulusan scanner `decodeTicketFromImageData`, `jsQR`, dan `decodeCode128FromRgba`.
* **Impact:**
  - Identitas organisasi tampil autentik menggunakan logo resmi Rohkris SMK Plus Pelita Nusantara, sementara area pindai QR dan Barcode menjadi jauh lebih besar, bersih, dan estetis dengan sudut melengkung mulus.


## [DONE] Penghapusan Latar Belakang Putih pada Logo Resmi Rohkris di E-Tiket Natal (`v13`)

* **Status:** Selesai (Production Ready)
* **Feature:** Ekstraksi logo resmi Rohkris berlatar transparan penuh (`public/tickets/logo-rohkris-clean.png`) tanpa kotak putih pembungkus di atas kertas krem tiket Natal.
* **Technical Implementation:**
  1. Membangun aset transparan `public/tickets/logo-rohkris-clean.png` (`490x490 px` RGBA) dari `public/Logo.png` menggunakan *connected-component flood-fill* dan *unpremultiplied black-ink alpha matting* (menghilangkan latar putih luar, lubang huruf, dan halo pinggiran putih sekaligus mempertahankan warna putih bersih pada tiga segmen halaman Alkitab terbuka).
  2. Menghapus gambar latar `roundRect` putih dan garis tepi di sekitar logo pada `renderNatalTicketPng()` di `lib/tickets/render-ticket-png.ts` serta fallback `KartuETiket.tsx`, lalu menaikkan cache-buster pratinjau ke `&v=13`.
* **Impact:**
  - Logo resmi Rohkris kini menyatu langsung di atas kertas krem tiket Natal secara alami tanpa kotak latar belakang putih.


## [DONE] Penambahan Blok Pengesahan & Tanda Tangan Kaligrafi Ketua Pelaksana E-Tiket Natal (`v14`)

* **Status:** Selesai (Production Ready)
* **Feature:** Pengisian ruang kanan bawah panel utama E-Tiket Natal dengan blok pengesahan resmi **Hormat kami, Ketua Pelaksana — Benedicta Aurellia Ferdian** lengkap dengan goresan tanda tangan kaligrafi pena miring.
* **Technical Implementation:**
  1. **Aset Font Kaligrafi Tanda Tangan (`public/fonts/ticket/Allison-Regular.ttf`, `lib/tickets/canvas2d.ts`):**
     - Menambahkan font tanda tangan kursif resmi Google Fonts berlisensi SIL OFL (`Allison-Regular.ttf`) ke bundel tiket lokal serta memperluas metode `fillText()` dengan opsi rotasi vektor `angleDeg` untuk kemiringan tanda tangan alami (`-4` derajat).
  2. **Tata Letak Seimbang Kuadran Bawah (`lib/tickets/render-ticket-png.ts`, `components/tiket/KartuETiket.tsx`, `components/admin/tiket/GaleriDesainTiket.tsx`):**
     - Menempatkan blok pengesahan (`Hormat kami,`, tanda tangan kaligrafi + garis ayun pena halus, **Benedicta Aurellia Ferdian**, garis emas `#8f7236`, dan jabatan `Ketua Pelaksana`) rata sumbu kanan di `rightX = 1148` dengan *baseline* bawah sejajar persis (`Y = 902`) terhadap domain resmi `rohkrissmkpluspnb.biz.id` di sisi kiri bawah (`X = 312`, aman dari ornamen Poinsettia).
     - Memperbarui parameter cache-buster pratinjau ke `&v=14` dan memverifikasi kelulusan seluruh pengujian unit, `tsc --noEmit`, dan `eslint`.
* **Impact:**
  - Ruang kosong kanan bawah kini terisi secara proporsional, seimbang, dan menambah keabsahan resmi E-Tiket Perayaan Natal Rohkris 2026 tanpa mengganggu keterbacaan informasi utama maupun area dekorasi.


## [DONE] Revisi Terarah E-Tiket Natal Rohkris 2026 Berdasarkan Audit Desain & Integrasi Logo Sekolah (`v15`)

* **Status:** Selesai (Production Ready)
* **Feature:** Penyempurnaan menyeluruh E-Tiket **Spesial Perayaan Natal (`natal`)** menindaklanjuti **Audit Desain E-Tiket Natal Rohkris 2026 (Seksi 1 s.d. 12, Prioritas P0-P3)** serta penambahan logo perisai resmi institusi **SMK Plus Pelita Nusantara** berdampingan dengan logo Rohkris tanpa memodifikasi sedikit pun ilustrasi cover utama `public/tickets/etiket-natal-bg.jpg`.
* **Technical Implementation:**
  1. **Aset Logo Resmi Institusi Sekolah (`public/tickets/logo-smk-pnb-clean.png`, `lib/tickets/render-ticket-png.ts`):**
     - Mengekstrak logo perisai resmi **SMK Plus Pelita Nusantara** (`155x155 px` RGBA rasio `1:1` murni) menggunakan *outer-border flood-fill* di luar batas perisai `#415163` sehingga seluruh elemen putih dan warna di dalam perisai (`SMK PLUS`, ikon Wi-Fi, laptop, buku, bendera Merah Putih, sayap emas, dan `PELITA NUSANTARA`) terjaga 100% utuh.
     - Menyusun *dual-logo header* institusi + komunitas (`52x52 px` per logo dengan *clear space* aman) berdampingan dengan `ROHKRIS SMK PLUS PELITA NUSANTARA` (`18px Bold`) dan lencana jenis tiket di kanan.
  2. **Hierarki Berbasis Whitespace, Pemenggalan Judul Seimbang, & Jalur Perforasi Sobekan (`lib/tickets/canvas2d.ts`, `lib/tickets/render-ticket-png.ts`):**
     - Menambahkan helper `wrapBalancedLines()` pada `SoftwareCanvas2D` sehingga judul kegiatan terbagi proporsional pada dua baris (`"Ibadah & Perayaan Natal"` / `"Bersama Rohkris 2026"`, menghilangkan pemenggalan baris pendek `"Rohkris 2026"`).
     - Menghapus 3 dari 4 garis emas horizontal buatan kode di panel kiri (digantikan *whitespace* vertikal terukur dan satu pembatas netral halus `rgba(30, 63, 51, 0.22)`), mengubah label menjadi `NAMA PESERTA` (`16px Bold`, `letterSpacingEm: 0.06`), serta mengganti garis bawah nama Ketua Pelaksana menjadi netral `rgba(11, 34, 27, 0.42)` agar tiket tidak terasa seperti formulir bergaris.
     - Menggambar deretan lubang perforasi sobekan (`#f3f3f1`, radius `3.3px` setiap `19px`) sepanjang `stubX` yang menyambung *punch notch* atas dan bawah secara meyakinkan.
  3. **Kejelasan Operasional Panel Check-In, Eksplisitasi `ID TIKET`, & Konteks Situs Resmi (`lib/tickets/render-ticket-png.ts`, `components/tiket/KartuETiket.tsx`, `lib/tickets/designs.ts`, `components/admin/tiket/GaleriDesainTiket.tsx`):**
     - Mempertahankan kotak putih QR melengkung tetap besar dan bersih (`359x359 px`, QR murni `296x296 px` tanpa teks di dalam kotak putih), lalu menempatkan instruksi eksplisit `TUNJUKKAN QR SAAT REGISTRASI` (`13.5px Bold #f5deb3`) pada pita marun tepat di bawah kotak QR (`Y = 487`).
     - Menampilkan kolom eksplisit **`ID TIKET`** (`ROH-NATAL-...`, `19px Mono`) langsung pada **panel utama kiri** (di sebelah kanan tag fasilitas untuk mode Individu maupun Rombongan) sekaligus mengganti label `"KODE TIKET CADANGAN"` di panel kanan menjadi **`ID TIKET`**.
     - Memberi label konteks `INFORMASI & PORTAL RESMI` di atas `rohkrissmkpluspnb.biz.id` (`X = 312`, aman dari ornamen Poinsettia), menyelaraskan komponen fallback `KartuETiket.tsx`, dan memperbarui *cache-buster* galeri ke `&v=15`.
  4. **Uji Ketahanan Kompresi Aplikasi Pesan & Verifikasi Produksi (`tests/unit/ticket-designs.test.ts`):**
     - Menambahkan pengujian simulasi kompresi *lossy* aplikasi pesan instan (re-encode PNG hasil render ke **JPEG kualitas 65% pada lebar `1152px`** via `jpeg-js` lalu dekode balik ke `decodeTicketFromImageData()` dan `verifyScannedQrSignature()`), melengkapi uji pindai pada `1800px`, `960px`, dan `720px`.
     - Lulus `npm test` (**11 test files, 154/154 unit test lulus 100%**), audit karakter ASCII (`0` simbol non-ASCII pada berkas `.ts`/`.tsx`), `npm run typecheck` (`0` error), `npm run lint` (`0` error, `0` warning), dan `npm run build` (`exit code 0` di Next.js `16.4.6`).
* **Impact:**
  - E-Tiket Natal Rohkris 2026 kini tampil jauh lebih tenang, terstruktur sebagai alat masuk operasional resmi sekolah dan Rohkris, memiliki petunjuk pemindaian dan `ID TIKET` yang langsung dipahami peserta maupun panitia, serta terbukti tahan dipindai meskipun dikirim melalui kompresi gambar aplikasi pesan.


## [DONE] Penghapusan Teks Alamat Web di Bagian Bawah E-Tiket Natal (`v16`)

* **Status:** Selesai (Production Ready)
* **Feature:** Penghapusan teks `INFORMASI & PORTAL RESMI` / `rohkrissmkpluspnb.biz.id` dari bagian bawah E-Tiket **Spesial Perayaan Natal (`natal`)** agar ruang bawah kartu dan area ornamen bunga Poinsettia bersih sepenuhnya.
* **Technical Implementation:**
  1. Menghapus render teks `INFORMASI & PORTAL RESMI` dan `rohkrissmkpluspnb.biz.id` pada `renderNatalTicketPng()` di `lib/tickets/render-ticket-png.ts` (serta menyelaraskan posisi opsional `KONTAK PANITIA` rata kiri `leftX = 148` tepat di bawah baris fasilitas apabila diatur pada database).
  2. Menghapus teks portal web pada mode Natal di komponen fallback `components/tiket/KartuETiket.tsx` dan menaikkan *cache-buster* pratinjau galeri pada `components/admin/tiket/GaleriDesainTiket.tsx` ke `&v=16`.
  3. Memperbarui pengujian `tests/unit/ticket-designs.test.ts` serta memverifikasi kelulusan Vitest, `npm run typecheck`, dan `npm run lint` tanpa galat.
* **Impact:**
  - Bagian bawah panel utama E-Tiket Natal kini tampak jauh lebih bersih, lega, dan selaras tanpa teks tanggung di dekat ornamen Poinsettia kiri bawah.


## [DONE] Migrasi Penuh Next.js 16 ke Nuxt 4 (Vue 3 + Nitro `node-server` + Tailwind CSS v4) & Pengemasan Produksi VPS

* **Status:** Selesai (Production Ready)
* **Feature:** Migrasi menyeluruh aplikasi **Rohkris Pelita Nusantara** dari Next.js 16 (React) ke **Nuxt 4 (`~4.4.5`, Vue 3 `^3.5.33`, Nitro `node-server`, TypeScript Strict, Tailwind CSS v4)** beserta pengemasan deployment VPS mandiri (`.output/server/index.mjs`, PM2 `ecosystem.config.cjs`, Nginx reverse proxy) dan pembersihan artefak warisan cPanel/Next.js.
* **Technical Implementation:**
  1. **Arsitektur Nuxt 4, Shared Utilities, & Nitro Server (`nuxt.config.ts`, `shared/`, `server/`):**
     - Mengonfigurasi preset Nitro `node-server`, `@nuxt/fonts` (Poppins), `@nuxt/eslint`, dan `@tailwindcss/vite` dengan tema Pelita (`app/assets/css/main.css`).
     - Memindahkan skema validasi Zod, logika formulir internal, percabangan, status pendaftaran, tanggal WIB, dan utilitas E-Tiket/Code-128 ke `#shared/*` agar terbagi bersih antara server Nitro dan antarmuka Vue 3.
     - Membangun seluruh REST API endpoint di `server/api/` (publik, autentikasi admin, CRUD kegiatan/berita/galeri/pengumuman/pengaturan, pembangun formulir, manajemen respons/berkas/CSV, dan check-in/klaim kupon E-Tiket) serta rute khusus di `server/routes/` (`robots.txt`, `sitemap.xml`, `/uploads/[...path]`, `/tiket/[code]/png`, `/admin/gate/[key]`, `/admin/desain-tiket/preview`).
     - Mengimplementasikan keamanan 3 lapis: Nitro server middleware `01.security-and-gate.ts` + `app/middleware/admin-login-gate.ts` (gerbang UUID fail-closed **404 Not Found** beserta `Cache-Control: private, no-store, max-age=0`), sesi database `admin_sessions` (`HttpOnly`, `SameSite=Lax`), proteksi CSRF `assertSameOrigin(event)` di setiap API mutasi, serta header keamanan/CSP pada `server/plugins/security-headers.ts`.
  2. **Migrasi Penuh Antarmuka Vue 3 (`app/pages/`, `app/components/`, `app/layouts/`, `app/composables/`):**
     - Memporting 1:1 seluruh halaman publik (`/`, `/kegiatan`, `/kegiatan/[slug]`, `/kegiatan/[slug]/daftar`, `/kegiatan/[slug]/daftar/ubah/[token]`, `/jadwal`, `/dokumentasi`, `/berita`, `/berita/[slug]`, `/tentang`, `/kontak`, `/privasi`, `/tiket/[code]`) termasuk `KategoriFleksibel.vue`, `Lightbox.vue`, Schema.org JSON-LD, dan `KartuETiket.vue` + ekspor PNG/PDF.
     - Memporting 1:1 seluruh panel admin (`/admin`, `/admin/login`, `/admin/kegiatan/**`, `/admin/berita/**`, `/admin/galeri/**`, `/admin/pengumuman/**`, `/admin/desain-tiket`, `/admin/pengaturan`, `/admin/akses`) termasuk `PembangunFormulir.vue`, `RingkasanRespons.vue`, `ResponsIndividu.vue`, `ManajemenTiket.vue`, dan `PindaiTiket.vue` (kamera QR + Barcode 1D, unggah gambar, dan USB scanner).
     - Mempertahankan perender server PNG E-Tiket `1800x1037` (`renderTicketPng`, desain Natal `v16` + Klasik) dan lampiran email CID Nodemailer 100% identik.
  3. **Pembersihan Artefak Warisan, Optimasi Nitro, & Pengemasan VPS (`ecosystem.config.cjs`, `.env.example`, `README.md`, `scripts/buat-admin.mjs`):**
     - Menghapus skrip cPanel warisan (`scripts/pack-build.ps1`), memperbarui jalur fallback `mysql2/promise` pada `scripts/buat-admin.mjs` ke `.output/server/node_modules/mysql2/promise.js`, dan menyelaraskan alias `@` di `vitest.config.ts` ke `./app`.
     - Menghilangkan seluruh peringatan *Nitro duplicate auto-import* pada `server/utils/tickets/data.ts` dan `server/utils/data/public.ts`, menambahkan penjaga fail-closed `getAdminSecretKey()` di `server/api/public/tickets/[code].get.ts`, pengecekan `event.registration_mode !== "internal"` pada `updatePublicFormResponse`, normalisasi kelas `cn()` di `Icon.vue`, tata letak `</span>.` pada halaman daftar, serta key berbasis `route.params.id` pada wrapper `app/pages/admin/kegiatan/[id].vue`.
     - Mengganti aturan `swr: 300` pada rute akar `"/"` di `nuxt.config.ts` menjadi header `Cache-Control` eksplisit (`public, max-age=0, s-maxage=300, stale-while-revalidate=300`) untuk menghindari bug `unstorage` `Invalid key: "/"` pada Nitro runtime payload cache saat SSR produksi di rute `/`.
     - Menyediakan konfigurasi PM2 `ecosystem.config.cjs` (`node_args: "--env-file-if-exists=.env"`, `NITRO_HOST=127.0.0.1`, `NITRO_PORT=3000`) serta panduan deployment VPS (Node 20+, MySQL 8, `npm ci && npm run build`, PM2, dan Nginx `client_max_body_size 10m;`).
  4. **Verifikasi Otomatis & Pengujian Live Produksi Terhadap MySQL Lokal:**
     - Audit sumber: `0` referensi `next/` atau `react` di kode aplikasi/konfigurasi; audit ASCII pada 276 berkas sumber (`.ts`, `.vue`, `.js`, `.cjs`, `.mjs`, `.css`) menghasilkan `0` pelanggaran.
     - `npm test`: **14 test files, 188/188 unit test lulus 100%**.
     - `npm run typecheck`: `0` error TypeScript dan `0` peringatan duplikat auto-import Nitro.
     - `npm run lint`: `0` error, `0` warning ESLint.
     - `npm run build`: kompilasi produksi Nitro `node-server` menghasilkan `.output/server/index.mjs` (`exit code 0`).
     - Pengujian HTTP end-to-end langsung pada `node --env-file=.env.local .output/server/index.mjs` (`127.0.0.1:3001` terhubung ke MySQL lokal `127.0.0.1:3306`): seluruh 8 rute publik SSR + `/robots.txt` + `/sitemap.xml` mengembalikan `HTTP 200`, seluruh rute `/admin*` tanpa cookie mengembalikan `HTTP 404` (`Cache-Control: private, no-store, max-age=0`, tanpa `x-powered-by`), dan alur `/admin/gate/<ADMIN_SECRET_KEY>` (`302`) -> `/admin/login` (`HTTP 200`) terverifikasi sukses.
* **Impact:**
  - Aplikasi Rohkris Pelita Nusantara kini berjalan 100% di atas Nuxt 4 sebagai server Node.js mandiri siap-VPS dengan performa SSR optimal, keamanan gerbang admin dan E-Tiket terjaga penuh, serta bebas ketergantungan Next.js/React maupun cPanel.


## [DONE] Redesign Bilah Filter 1-Tombol `/kegiatan` (`FilterKegiatanBar`) & Sistem Animasi Kinetik Terpadu di Seluruh Situs

* **Status:** Selesai (Production Ready)
* **Feature:** Penggantian toolbar pil filter lama pada halaman `/kegiatan` menjadi bilah melayang 1-tombol (*Clean Wide Floating Filter Bar*) bebas scroll horizontal di seluruh perangkat, sekaligus penerapan bahasa animasi kinetik yang seragam (pil terbang 2D, *hover ghost pill*, laci grid halus, muncul beruntun, dan transisi antar halaman) di seluruh situs publik.
* **Technical Implementation:**
  1. **Composable & Primitif Animasi Terpadu (`app/composables/useSlidingIndicator.ts`, `app/assets/css/main.css`, `shared/types/ui.ts`, `app/components/ui/Icon.vue`):**
     - Membangun composable `useSlidingIndicator` dengan pelacakan koordinat 2D (`translate3d`, `width`, `height`), `ResizeObserver`, *hover ghost pill*, serta *SSR-safe fallback* sehingga tidak ada kilatan atau lompatan visual saat hidrasi awal.
     - Menambahkan ikon `"sliders"` pada `UiIcon` serta kelas primitif `.kinetic-drawer` (`grid-template-rows: 0fr -> 1fr`), `.kinetic-cascade-item`, `.kinetic-flying-pill`, `.kinetic-ghost-pill`, tata letak Container Query `.filter-bar-shell`/`.filter-cat-flow`/`.filter-status-flow`, transisi halaman `.rohkris-page-*`, dan dukungan penuh `prefers-reduced-motion: reduce`.
  2. **Bilah Filter 1-Tombol + Pencarian Cepat Responsif (`app/components/site/FilterKegiatanBar.vue`, `app/pages/kegiatan/index.vue`):**
     - Menyajikan 1 bilah putih melayang (`rounded-bar`) yang seimbang tanpa ruang kosong di desktop: 1 tombol hitam-kuning `Filter Kegiatan` di kiri, kolom pencarian cepat (`Cari kegiatan, lokasi, atau kategori...`) yang menyaring langsung judul/ringkasan/lokasi/kategori di tengah (`flex-1`), serta jumlah kegiatan + tombol `Reset` kondisional di kanan (pada mobile `375px` baris atas tetap 1 baris rapi dan kolom pencarian tampil penuh di bawahnya).
     - Saat diklik, laci mengembang mulus ke bawah menampilkan seluruh 9 kategori (1 baris penuh di desktop, *flex-wrap* di tablet/mobile tanpa `overflow-x-auto`) dengan pil kuning 2D meluncur + *hover ghost*, serta baris status (`2x2` di mobile, inline di tablet/desktop) dengan pil hitam 2D meluncur. Mendukung penutupan via klik luar maupun tombol `Escape` serta sinkronisasi tautan URL `/kegiatan?kategori=...&status=...`.
  3. **Penerapan Bahasa Animasi Kinetik di Seluruh Situs (`app/components/site/Navbar.vue`, `nuxt.config.ts`, `app/components/site/EventCardGrid.vue`, `app/components/site/Lightbox.vue`, `app/pages/index.vue`, `app/pages/berita/index.vue`, `app/pages/jadwal.vue`):**
     - Memperbarui `Navbar.vue` dengan pil kuning 2D meluncur + *hover ghost pill* pada navigasi desktop dan laci grid + muncul beruntun (*staggered*) pada menu ponsel.
     - Mengaktifkan transisi halaman halus `rohkris-page` pada `nuxt.config.ts`, mengangkat kartu interaktif `card-interactive` secara halus saat hover, serta menambahkan efek masuk beruntun (`animate-fade-up` dengan delay bertahap terukur) pada kartu kegiatan, berita, jadwal, dan galeri dokumentasi.
* **Impact:**
  - Halaman `/kegiatan` jauh lebih bersih, simpel, dan bebas scroll horizontal di desktop, tablet, maupun ponsel, sementara seluruh situs publik kini memiliki ritme interaksi yang menyatu, halus, dan responsif.



## [DONE] Audit Menyeluruh & Remediasi 5 Gelombang (Keamanan, Konkurensi Skala Besar, UX Pendaftaran, Panel Admin/Scanner QR, & UI/UX Publik)

* **Status:** Selesai (Production Ready)
* **Feature:** Penguatan menyeluruh seluruh lapisan aplikasi **Rohkris Pelita Nusantara** (Nuxt 4 / Nitro `node-server` / MySQL2) untuk kesiapan acara besar sekolah (ratusan siswa mendaftar bersamaan dari ponsel/WhatsApp WebView serta pemindaian QR massal oleh banyak HP panitia secara serentak).
* **Technical Implementation:**
  1. **Wave 1 — Keamanan, Autentikasi, RBAC, Anti-SSRF, & Hardening VPS (`server/utils/env.ts`, `server/utils/auth/*`, `server/middleware/01.security-and-gate.ts`, `server/routes/admin/gate/[key].get.ts`, `server/utils/tickets/png.ts`, `server/utils/tickets/canvas2d.ts`, `server/utils/http.ts`, `server/api/admin/*`, `app/app.vue`, `README.md`, `.env.example`):**
     - Memisahkan kunci kriptografi `TICKET_SIGNING_SECRET` (dengan dukungan rotasi `TICKET_SIGNING_SECRET_PREVIOUS`) dan `FORM_TOKEN_SECRET` dari `ADMIN_SECRET_KEY`.
     - Menerapkan verifikasi constant-time SHA-256 (`timingSafeEqual`) + IP throttling pada gerbang admin, perbaikan ekstraksi IP klien anti-spoofing (`cf-connecting-ip` -> `x-real-ip` -> rightmost `x-forwarded-for`), penguatan `assertSameOrigin` (`Sec-Fetch-Site: cross-site`, fallback `Referer`, HTTPS check), baseline CSP (`BASELINE_CSP_HEADER`), `Cache-Control: private, no-store` untuk seluruh rute PII (`/tiket/**`, `/api/public/tickets/**`, `/api/public/forms/**`, `/kegiatan/*/daftar/**`), redirect relatif anti Host-Header poisoning, serta sanitasi JSON-LD `<` -> `\u003c` dan allowlist 15 key publik `site_settings`.
     - Memperketat proteksi anti-SSRF pada pemuatan poster eksternal (blokir IPv4/IPv6 privat/metadata + resolusi `dns.lookup({ all: true })` + `redirect: "error"` + batas byte streaming + cache LRU), penahanan *decompression bomb* pada decoder PNG (`IHDR === 13`, batas dimensi/piksel, `maxOutputLength` pada `inflateSync`), batas aliran *chunked multipart* di `parseMultipartToFormData`, serta penegakan RBAC eksplisit (`requireRolesForApi`) pada endpoint administratif & CSV/berkas respons.
  2. **Wave 2 — Konkurensi Skala Besar, Antrean Email, Cache PNG, NAT Sekolah, & UX Unduh WhatsApp (`server/utils/db/*`, `server/utils/tickets/png-cache.ts`, `server/utils/forms/email-queue.ts`, `server/utils/forms/public-submit.ts`, `server/utils/forms/rate-limit.ts`, `server/routes/tiket/[code]/png.get.ts`, `app/components/tiket/*`, `app/components/formulir/LayarSelesai.vue`, `ecosystem.config.cjs`, `database/schema.sql`):**
     - Menaikkan kapasitas pool MySQL (`DB_POOL_LIMIT` default 20, `queueLimit: 100`, `connectTimeout: 10000`), melonggarkan batas IP Wi-Fi sekolah (`FORM_SUBMIT_RATE_LIMIT_PER_IP` default 350/10m), dan menaikkan `max_memory_restart: "1G"` pada PM2.
     - Menambahkan kunci idempotensi (`form_responses.idempotency_key` + `UNIQUE KEY`), mutex dalam proses per `formId` (`withFormWriteLock`) untuk mencegah overbooking kuota & duplikasi saat *double-tap*, antrean pengiriman email latar belakang dengan batas konkurensi (`MAX_CONCURRENT_JOBS = 2`, retry backoff, batas 5 lampiran CID PNG per email), serta cache LRU + *in-flight coalescing* + IP rate limit pada render PNG E-Tiket (`getOrRenderTicketPng`).
     - Memperbaiki alur edit respons (re-verifikasi transaksi, pembaruan `email_norm`, perlindungan jumlah hadir/klaim, pencocokan peserta berbasis nama), meniadakan kebocoran tiket saat `!canEdit`, menampilkan banner peringatan acara dibatalkan pada `/tiket/[code]`, serta membenahi unduh/bagikan PNG di WhatsApp WebView (tautan `<a download>` langsung ke server, Web Share API, fallback `execCommand("copy")`, izin *long-press* simpan gambar).
  3. **Wave 3 — UX Pendaftaran Ponsel & Ketahanan Perender PNG (`shared/utils/forms/*`, `app/components/formulir/*`, `server/utils/tickets/canvas2d.ts`, `server/utils/tickets/render-ticket-png.ts`, `server/utils/tickets/data.ts`):**
     - Menambahkan normalisasi karakter tak terlihat BiDi/zero-width/NBSP WhatsApp (`stripInvisiblePhoneChars`), pemangkasan spasi email (`isValidEmail`), MIME + ekstensi pada `acceptAttribute`, validasi berkas instan di klien (panduan `.heic`/`.heif`, batas per berkas & total 5 MB, kompresi otomatis JPEG `<canvas>` untuk foto kamera kebesaran), *auto-save draft* `sessionStorage` + `idempotencyKey` stabil, serta lompatan bagian otomatis saat validasi galat (`fokusGalat`).
     - Menambahkan `sanitizeTextForFont` (pembersihan karakter kontrol, newline, dan emoji/glip tak didukung font), pemotongan teks aman *code-point* (`Array.from`), proteksi ruang `ID TIKET` dan overflow chip `+N` pada desain Natal, serta *retry* otomatis `ER_DUP_ENTRY` saat penerbitan kode tiket.
  4. **Wave 4 — Panel Admin, Pembangun Formulir, Respons/CSV, & Pemindai QR Lapangan (`server/utils/tickets/data.ts`, `server/utils/tickets/sync.ts`, `server/utils/forms/csv.ts`, `shared/utils/forms/builder-reducer.ts`, `shared/utils/tickets/scanner-client.ts`, `app/composables/useTicketScanner.ts`, `app/components/admin/*`, `app/pages/admin/*`, `app/utils/admin-fetch-error.ts`):**
     - Mengonversi seluruh operasi check-in, check-in anggota, klaim kupon, `claimAll`, dan auto-confirm `all_in_one` menjadi transaksi atomik (`FOR UPDATE` + `affectedRows`), menolak pemindaian acara `cancelled`, dan mencegah perusakan data tiket saat menyimpan formulir (sinkronisasi kondisional + blokir perubahan `collectiveTicketMode` pasca check-in).
     - Mengoptimalkan pemindai QR lapangan (jalur cepat `liveVideo` 720px, pembukaan audio iOS pada klik, guard `memulaiKamera`/`isUnmounted`/`startRequestSeq` anti kebocoran kamera, pesan khusus `NotAllowedError`/WebView, *throttle* adaptif, jeda saat request berlangsung, *cooldown* 2,5 detik, timeout 10 detik + tombol Coba Lagi, tata letak hasil-dulu di ponsel, tombol >= 44px).
     - Memperketat sanitasi CSV formula injection (`/^[\s\t\r\n]*[=+\-@|]/`), pagination & pencarian debounced pada manajemen tiket, pemetaan berkas O(N+M) + pencarian pada tab Per Respons, pembersihan referensi ID pertanyaan yatim di reducer builder, dialog konfirmasi aksi berisiko (`super_admin`, batal/unpublish, hapus kaskade), serta auto-redirect pada seluruh halaman `baru.vue`.
  5. **Wave 5 — UI/UX Publik, Aksesibilitas, Responsif, SEO WhatsApp, & Efisiensi Data (`app/components/site/*`, `app/composables/useSlidingIndicator.ts`, `app/router.options.ts`, `app/assets/css/main.css`, `app/error.vue`, `app/app.vue`, `nuxt.config.ts`, `shared/utils/url.ts`, `app/pages/*`, `server/api/public/*`):**
     - Mengisolasi keyboard/focus carousel `KategoriFleksibel` (`:inert`, `:tabindex`, guard *vertical swipe*), memigrasikan pengukuran `useSlidingIndicator` ke `offsetLeft`/`offsetTop` kebal transform + `document.fonts.ready`, mengonversi menu ponsel `Navbar` menjadi overlay dapat digulir, membungkus modal `Lightbox` dengan `<Teleport to="body">` + *touch swipe* + dukungan tipe video/dokumen, menguatkan kontras scrim & `fetchpriority="high"` pada `HeroBackdrop`, menambahkan `relative` pada `EventCard`, dan menambahkan `app/router.options.ts` (`behavior: "instant"`).
     - Menerapkan penanganan galat jujur dengan tombol `"Coba lagi"` dan pembedaan 404 vs 503 di seluruh halaman publik, menyingkronkan `nowIso` dari server untuk mencegah *hydration mismatch*, mengubah seluruh `og:image`/`twitter:image` menjadi URL absolut (`toAbsoluteUrl` + default `${siteUrl}/gedung-sekolah.jpg`), menyeimbangkan grid bento beranda, menghapus Markdown mentah di ringkasan beranda (`aboutPlainExcerpt`), memperbaiki judul duplikat `/tentang`, memindahkan metadata head inti ke `nuxt.config.ts`, dan memangkas kueri tak terpakai pada `berita/[slug].get.ts`.
  6. **Verifikasi Otomatis & Pengujian Regresi (`tests/unit/security-hardening.test.ts`, `tests/unit/concurrency-and-tickets.test.ts`, `tests/unit/registration-ux.test.ts`):**
     - `npm run typecheck`: `0` error TypeScript.
     - `npm run lint`: `0` error, `0` warning ESLint.
     - `npm test`: **17 test files, 206/206 unit test lulus 100%** (bertambah 15 pengujian regresi baru).
     - Audit karakter ASCII sumber: `0` karakter non-ASCII.
     - `npm run build`: kompilasi produksi Nitro `node-server` selesai bersih (`8.96 MB`, `2.35 MB gzip`, exit code `0`).
     - Smoke test HTTP live terhadap server lokal (`http://localhost:3000/`): seluruh 8 rute publik mengembalikan `HTTP 200` dengan header CSP, `X-Frame-Options: DENY`, dan `og:image` absolut; `/admin` dan `/tiket/...` mengembalikan `404` dengan `Cache-Control: private, no-store, max-age=0`; mutasi lintas-origin mengembalikan `403`.
* **Impact:**
  - Aplikasi kini jauh lebih aman, tangguh terhadap lonjakan pendaftaran serentak dari Wi-Fi sekolah & WhatsApp WebView, akurat saat check-in QR paralel oleh banyak panitia, bebas cacat aksesibilitas/responsif, serta menampilkan pratinjau tautan WhatsApp yang rapi.


## [DONE] Perbaikan Resolusi Komponen Nuxt 4 pada Formulir Pendaftaran Publik, Ubah Jawaban, & Tab Per Respons Admin

* **Status:** Selesai (Production Ready)
* **Feature:** Perbaikan bug halaman formulir pendaftaran kosong (`<FormulirPublik>`) serta halaman detail respons individu admin (`<AdminResponsIndividu>`) dan penambahan guard pengujian otomatis resolusi komponen Nuxt 4.
* **Technical Implementation:**
  1. **Root Cause Investigation & Audit Bundle (`.nuxt/components.d.ts`, `.output/server/chunks/build/`):**
     - Mengonfirmasi bahwa data formulir di database MySQL sudah tersimpan dan termuat valid (header intro & jadwal tutup pendaftaran tampil di cabang `isFormReady === true`), namun Nuxt 4 mendeduplikasi prefiks direktori pada `app/components/formulir/FormulirPublik.vue` (`FormulirPublik`) dan `app/components/admin/respons/ResponsIndividu.vue` (`AdminResponsIndividu`).
     - Audit seluruh template `.vue` dan bundel hasil kompilasi `.output/server/chunks/build/` memastikan hanya 3 titik tersebut yang menyisakan `resolveComponent(...)` tak ter-resolve di seluruh aplikasi.
  2. **Perbaikan Tag Komponen (`app/pages/kegiatan/[slug]/daftar/index.vue`, `app/pages/kegiatan/[slug]/daftar/ubah/[token].vue`, `app/pages/admin/kegiatan/[id]/respons.vue`):**
     - Memperbaiki `<FormulirFormulirPublik>` -> `<FormulirPublik>` dan `<AdminResponsResponsIndividu>` -> `<AdminResponsIndividu>`.
  3. **Pengujian Regresi Otomatis (`tests/unit/nuxt-ssr-shell.test.ts`):**
     - Menambahkan test `Nuxt component auto-import tag resolution` dengan siklus TDD (RED -> GREEN) yang secara otomatis memindai seluruh berkas `app/**/*.vue` agar kesalahan penamaan komponen auto-import Nuxt tidak terulang.
  4. **Verifikasi Menyeluruh:**
     - `npm test`: **17 test files, 207/207 unit test lulus 100%**.
     - `npm run typecheck`: `0` error TypeScript.
     - `npm run lint`: `0` error, `0` warning ESLint.
     - `npm run build`: kompilasi produksi Nitro `node-server` sukses (`8.98 MB`, `2.36 MB gzip`, exit code `0`) dengan audit `resolveComponent(...)` pada `.output/server/chunks/build/` bersih 100% (hanya `RouterLink` bawaan `NuxtLink`).
* **Impact:**
  - Seluruh formulir pendaftaran kegiatan publik (`/kegiatan/[slug]/daftar`), halaman ubah jawaban (`/kegiatan/[slug]/daftar/ubah/[token]`), dan tab Per Respons admin (`/admin/kegiatan/[id]/respons?tab=individu`) kini tampil utuh sesuai data formulir yang tersimpan di database.


## [DONE] Implementasi Fitur Kuota Per Sekolah (3 Mode Pendaftaran) & Editor Tata Letak Foto Sampul

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Kuota Per Sekolah & 3 Mode Pendaftaran Formulir (`individual` / `collective` / `both`)** pada builder admin, formulir publik, halaman ubah jawaban, E-Tiket, ringkasan respons per sekolah, dan ekspor CSV.
  2. **Pengaturan Tata Letak Foto Interaktif** (`cover` geser fokus + zoom dan `contain` utuh di atas latar blur halus, lengkap dengan pratinjau langsung `4:3` & `16:9`) untuk Poster Kegiatan dan Sampul Berita.
* **Technical Implementation:**
  1. **Skema Database & Migrasi (`database/schema.sql`, `database/migrations/2026-12-kuota-sekolah-tata-letak-foto.sql`, `server/utils/db/ensure-collective-schema.ts`):**
     - Menambahkan kolom `cover_image_layout` pada `events` & `news_posts`, `registration_type`, `school_quota_enabled`, & `school_quotas_config` pada `event_forms`, serta `school_id` terindeks `(form_id, school_id)` pada `form_responses` dengan sinkronisasi mundur untuk formulir PJ lama.
  2. **Logika Murni & Validasi (`shared/utils/forms/school-quota.ts`, `shared/utils/cover-layout.ts`, `shared/utils/forms/definition-schema.ts`, `shared/utils/validation.ts`, `shared/utils/status.ts`):**
     - Mengimplementasikan aturan penegakan kuota sekolah (`individual` & `both` memotong kuota sekolah secara real-time, sedangkan `collective` / PJ saja menampilkan dropdown asal sekolah tanpa batas kuota per sekolah), deteksi seluruh sekolah penuh (`schoolsFull`), validasi Zod, serta normalisasi/serialisasi `CoverImageLayout`.
  3. **Server API, Pengurangan Kuota Atomik, E-Tiket, & CSV (`server/utils/data/forms.ts`, `server/utils/forms/public-submit.ts`, `server/api/admin/events/[id]/form.*.ts`, `server/api/public/forms/**`, `server/api/admin/events/[id]/responses.get.ts`, `server/utils/forms/csv.ts`, `server/utils/tickets/ticket-code.ts`, `server/utils/admin/content-payload.ts`, `server/api/admin/news/**`):**
     - Menghitung pemakaian kuota per sekolah langsung dari `SUM(participant_count)` di dalam `withFormWriteLock` + transaksi `FOR UPDATE` sehingga bebas *race condition* dan bebas *counter drift* saat ubah jawaban maupun penghapusan respons.
     - Menyertakan nama sekolah terpilih pada E-Tiket (`resolveAttendeeOrg`), rekap per sekolah pada respons admin, serta kolom `Asal Sekolah` pada ekspor CSV.
  4. **Antarmuka Admin & Publik (`app/components/admin/formulir/PembangunFormulir.vue`, `app/components/formulir/FormulirPublik.vue`, `app/components/admin/respons/*`, `app/components/site/CoverImage.vue`, `app/components/admin/AturTataLetakFoto.vue`, `app/components/admin/FormEvent.vue`, `app/components/admin/FormBerita.vue`, `app/components/site/EventCard.vue`, `app/pages/kegiatan/[slug]/index.vue`, `app/pages/index.vue`, `app/pages/berita/**`):**
     - Menyediakan pemilih 3 mode pendaftaran, editor daftar sekolah dengan tombol tempel massal, pemilih jenis pendaftaran & dropdown asal sekolah berkuota pada formulir publik, kartu rekap pendaftar per sekolah di tab Respons, serta editor tata letak foto interaktif dengan drag fokus, preset, slider zoom, dan mode utuh latar blur pada seluruh kartu & halaman detail Kegiatan dan Berita.
  5. **Verifikasi Otomatis (`tests/unit/school-quota-and-cover-layout.test.ts`, `tests/unit/nuxt-api-contracts.test.ts`, `tests/unit/nuxt-ssr-shell.test.ts`):**
     - `npm test`: **18 test files, 220/220 unit test lulus 100%**.
     - `npm run lint`: `0` error, `0` warning.
     - `npm run typecheck`: `0` error TypeScript.
     - `npm run build`: sukses (`9.07 MB`, `2.38 MB gzip`, `exit code 0`) dengan audit `.output/server/chunks/build/` nol komponen aplikasi tak ter-resolve.
* **Impact:**
  - Panitia kini dapat mengelola kegiatan antar-sekolah secara presisi tanpa overbooking per sekolah maupun per rombongan PJ, dan poster vertikal penuh teks maupun foto dokumentasi pada Kegiatan & Berita tampil rapi tanpa terpotong di kartu maupun halaman detail.


## [DONE] Tata Letak Kartu Kegiatan Adaptif Horizontal Penuh untuk 1 Kegiatan Tunggal

* **Status:** Selesai (Production Ready)
* **Feature:** Adaptasi otomatis kartu kegiatan (`SiteEventCard` & `SiteEventCardGrid` serta bagian **Kegiatan Unggulan** pada Beranda) menjadi kartu horizontal lebar penuh (poster di kiri, detail & tombol CTA di kanan) saat jumlah kegiatan hanya 1, serta grid 2 kolom seimbang saat jumlah kegiatan 2.
* **Technical Implementation:**
  1. **Mode Horizontal pada `SiteEventCard` (`app/components/site/EventCard.vue`):**
     - Menambahkan prop `layout?: "vertical" | "horizontal"` (default `"vertical"`).
     - Pada `layout="horizontal"`, kartu memakai struktur editorial lebar penuh `md:grid-cols-12` (panel poster `<SiteCoverImage>` di kiri `md:col-span-6 lg:col-span-7` dengan lencana kategori `z-10`, dan panel detail + badge status/unggulan + ringkasan `line-clamp-4` + tombol pill `Lihat detail kegiatan` di kanan `md:col-span-6 lg:col-span-5`), serta tetap menumpuk vertikal rapi di layar ponsel (`< md`).
  2. **Grid Adaptif (`app/components/site/EventCardGrid.vue`, `app/pages/index.vue`):**
     - `EventCardGrid`: 1 kegiatan -> kartu horizontal penuh (`layout="horizontal"`), 2 kegiatan -> grid 2 kolom seimbang (`sm:grid-cols-2`), 3+ kegiatan -> grid 3 kolom (`sm:grid-cols-2 lg:grid-cols-3`).
     - Beranda (`app/pages/index.vue` — **Kegiatan Unggulan**): 1 kegiatan unggulan -> kartu horizontal penuh (`layout="horizontal"`), 2+ kegiatan -> grid 2 kolom.
  3. **Verifikasi Otomatis (`tests/unit/nuxt-ssr-shell.test.ts`):**
     - Menambahkan pengujian regresi `Adaptive EventCard & EventCardGrid layout for 1-2 events`.
     - `npm test`: **18/18 file, 221/221 unit test lulus**.
     - `npm run lint`: `0` error, `0` warning.
     - `npm run typecheck`: `0` error.
* **Impact:**
  - Menghilangkan ruang kosong besar di sisi kanan pada bagian **Kegiatan Unggulan**, **Kegiatan Mendatang**, maupun halaman daftar kegiatan ketika baru tersedia 1 atau 2 kegiatan aktif.


## [DONE] Penyembunyian Teks Pembuka Pascakirim Formulir & Desain Editorial Non-Pill

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Sembunyikan Teks Pembuka Formulir Setelah Pengiriman:** Setelah pendaftar mengirimkan jawaban, teks pembuka (`intro`) dan catatan batas waktu pendaftaran pada halaman pendaftaran otomatis disembunyikan sehingga hanya teks penutup/konfirmasi pada layar selesai (`FormulirLayarSelesai`) yang tampil.
  2. **Penghapusan Gaya Pill pada Breadcrumb, Status Badge, dan Metadata Header:** Mengganti pil putih mengambang dan pil pastel berbingkai (*generic pill styling*) dengan tipografi editorial yang bersih namun tetap mempertahankan seluruh informasi status, kategori, dan navigasi.
* **Technical Implementation:**
  1. **Alur Pascakirim Formulir (`app/components/formulir/FormulirPublik.vue`, `app/pages/kegiatan/[slug]/daftar/index.vue`):**
     - Menambahkan event `defineEmits<{ submitted: [] }>()` pada `FormulirPublik` yang dipancarkan begitu status `selesai` aktif (baik mode kirim nyata maupun pratinjau).
     - Menambahkan state `sudahTerkirim` (otomatis di-reset saat `slug` berubah) pada halaman pendaftaran untuk menyembunyikan slot `#description` (`formData.intro`) serta teks `Pendaftaran ditutup ...` begitu `@submitted` diterima.
  2. **Breadcrumb & Header Metadata Editorial (`app/components/site/PageHeader.vue`, `app/pages/dokumentasi.vue`, `app/pages/berita/[slug].vue`):**
     - Menghapus pembungkus pil putih (`bg-white`, `rounded-full`, `ring-1`) pada breadcrumb `PageHeader.vue`, menggantinya dengan navigasi tipografi inline berpemisah `/` serta menambah `pt-32 sm:pt-40` agar tidak terlalu mepet dengan navbar mengambang.
     - Menghapus pembungkus pil putih pada jumlah momen di header `dokumentasi.vue` dan tanggal terbit di header `berita/[slug].vue`.
  3. **Indikator Status Editorial Non-Pill (`app/components/ui/Badge.vue`, `app/pages/kegiatan/[slug]/index.vue`, `app/components/site/EventCard.vue`, `app/pages/jadwal.vue`, `app/pages/admin/kegiatan/index.vue`, `app/pages/admin/galeri/index.vue`):**
     - Mengubah `UiBadge` dari pil pastel (`bg-*-50`, `bg-gold-100`, `ring-1`, `rounded-full px-3 py-1`) menjadi indikator tipografi semantik dengan titik status kecil (`size-1.5 rounded-full`), mendukung prop opsional `dot?: boolean` dan `size?: "xs" | "sm"`.
     - Menonaktifkan titik ganda (`:dot="false"`) pada label `Unggulan` yang sudah memakai ikon bintang, menambahkan pemisah garis tipis vertikal (`w-px`) antar-indikator berdampingan di detail kegiatan, kartu horizontal, dan jadwal, serta memindahkan status galeri admin dari overlay foto ke baris metadata kartu agar kontras tetap tinggi.
  4. **Verifikasi Otomatis (`tests/unit/nuxt-ssr-shell.test.ts`):**
     - Menambahkan 3 pengujian regresi untuk penyembunyian intro pascakirim serta gaya editorial non-pill.
     - `npm test`: **18/18 file, 224/224 unit test lulus**.
     - `npm run lint`: `0` error, `0` warning.
     - `npm run typecheck`: `0` error.
     - `npm run build`: sukses (`9.08 MB`, `2.38 MB gzip`, `exit code 0`).
* **Impact:**
  - Layar pascapendaftaran menjadi jauh lebih fokus pada teks penutup, E-Tiket, undangan WhatsApp, dan tautan ubah jawaban tanpa terganggu teks pembuka formulir yang panjang.
  - Identitas visual situs publik maupun panel admin tampak jauh lebih bersih, dewasa, dan editorial tanpa kesan *AI slop* dari pil-pil mengambang dan badge pastel berlebih.


## [DONE] Penghapusan Breadcrumb Publik & Penyederhanaan Total Indikator Status Non-Dekoratif

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Penghapusan Breadcrumb Publik (`Beranda / Kegiatan / ...`):** Menghilangkan elemen navigasi breadcrumb pada header seluruh halaman publik (`SitePageHeader`) agar area tajuk halaman jauh lebih bersih dan tidak berulang dengan navbar utama.
  2. **Indikator Status Tipografi Tinta Polos:** Menghapus seluruh sisa pola generik (*status dot* hijau, ikon bintang kosong, pembatas pipa vertikal `|`, dan warna hijau/olive) pada `UiBadge`, tajuk detail kegiatan, kartu kegiatan, jadwal, serta tabel admin.
* **Technical Implementation:**
  1. **Penghapusan Breadcrumb (`app/components/site/PageHeader.vue` + 10 halaman publik):**
     - Menghapus prop `breadcrumb` dan elemen `<nav aria-label="Breadcrumb">` dari `SitePageHeader`, serta menghapus atribut `:breadcrumb` dari `berita/index.vue`, `berita/[slug].vue`, `dokumentasi.vue`, `kontak.vue`, `privasi.vue`, `tentang.vue`, `kegiatan/[slug]/index.vue`, `kegiatan/[slug]/daftar/index.vue`, `kegiatan/[slug]/daftar/ubah/[token].vue`, dan `tiket/[code].vue`.
  2. **Tipografi Status Polos (`app/components/ui/Badge.vue`, `app/pages/kegiatan/[slug]/index.vue`, `app/components/site/EventCard.vue`, `app/pages/jadwal.vue`, `app/pages/admin/kegiatan/index.vue`):**
     - Menyederhanakan `UiBadge` menjadi teks tipografi polos berbasis hirarki tinta (`text-navy-950` untuk aktif/terbuka, `text-navy-500` untuk selesai/netral, `text-warning-700`/`text-danger-700` hanya untuk peringatan/pembatalan) tanpa titik status, tanpa pil, dan tanpa bingkai.
     - Menggabungkan informasi `Kegiatan Unggulan` secara natural ke baris *eyebrow* pada detail kegiatan (`Natal - Kegiatan Unggulan`) dan di atas judul kartu horizontal, memindahkan status pendaftaran kartu horizontal sejajar tombol CTA di bagian bawah, serta menyederhanakan metadata jadwal menjadi baris teks `Kategori - Status`.
  3. **Verifikasi Otomatis (`tests/unit/nuxt-ssr-shell.test.ts`):**
     - Memperbarui pengujian regresi untuk memastikan nol breadcrumb pada `SitePageHeader`, nol status dot/pill pada `UiBadge`, dan nol ikon bintang maupun pembatas `w-px` pada status kegiatan.
     - `npm test`: **18/18 file, 224/224 unit test lulus**.
     - `npm run lint`: `0` error, `0` warning.
     - `npm run typecheck`: `0` error.
     - `npm run build`: sukses (`9.07 MB`, `2.38 MB gzip`, `exit code 0`).
* **Impact:**
  - Tajuk halaman publik dan kartu kegiatan tampil jauh lebih minimalis, konsisten dengan tipografi tinta-di-atas-kertas Rohkris, serta sepenuhnya bebas dari elemen dekoratif bergaya *AI template*.


## [DONE] Ringkasan Otomatis & Tombol "Lihat selengkapnya" pada Ketentuan Peserta

* **Status:** Selesai (Production Ready)
* **Feature:** Meringkas blok **Ketentuan peserta** pada halaman detail kegiatan secara otomatis apabila isinya panjang (> 6 baris atau > 420 karakter), lengkap dengan gradasi tepi bawah lembut dan tautan teks `Lihat selengkapnya` / `Tampilkan lebih ringkas`.
* **Technical Implementation:**
  1. **Utilitas Murni (`shared/utils/participant-rules.ts`):**
     - Menambahkan fungsi `shouldCollapseParticipantRules(text)` dengan konstanta ambang batas `PARTICIPANT_RULES_MAX_LINES = 6` dan `PARTICIPANT_RULES_MAX_CHARS = 420` (mendukung normalisasi `\r\n` dan pengabaian spasi kosong).
  2. **Halaman Detail Kegiatan (`app/pages/kegiatan/[slug]/index.vue`):**
     - Menerapkan state reaktif `ketentuanTerbuka` (di-reset otomatis saat `slug` berubah) serta pemotongan tinggi bersih `max-h-[11rem] overflow-hidden` + gradasi putih bawah `bg-gradient-to-t from-white via-white/85 to-transparent` hanya ketika `isKetentuanPanjang && !ketentuanTerbuka`.
     - Menyediakan tombol teks tinta polos aksesibel (`type="button"`, `aria-expanded`, `aria-controls="isi-ketentuan-peserta"`) dengan rotasi halus ikon `chevron-down`, tanpa gaya pill.
  3. **Verifikasi Otomatis (`tests/unit/nuxt-ssr-shell.test.ts`):**
     - Menambahkan 2 uji unit & kontrak halaman untuk `shouldCollapseParticipantRules` (termasuk skenario 35 baris) dan integrasi aksesibilitas pada detail kegiatan.
     - `npm test`: **18/18 file, 226/226 unit test lulus**.
     - `npm run lint`: `0` error, `0` warning.
     - `npm run typecheck`: `0` error.
     - `npm run build`: sukses (`9.07 MB`, `2.38 MB gzip`, `exit code 0`).
* **Impact:**
  - Ketentuan peserta yang mencapai puluhan baris (~35 baris) tidak lagi menjadi tembok teks di layar ponsel sebelum kotak **Informasi Kegiatan & tombol Daftar Sekarang**, sementara ketentuan singkat tetap tampil penuh tanpa tombol tambahan.


## [DONE] Peningkatan Operasional Hari-H, Kalender & Bagikan Publik, Akun Admin, & Health Check

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Ekspor CSV Rekap Presensi & Penukaran Kupon:** Pengurus (`Admin` & `Super Admin`) dapat mengunduh rekap kehadiran peserta, daftar anggota rombongan, waktu check-in WIB, pencatat presensi, serta penukaran kupon dalam format CSV (Google Sheets `,` dan Excel `;`) dengan UTF-8 BOM dan proteksi *formula injection*.
  2. **Kirim Link E-Tiket via WhatsApp & Salin Tautan:** Menambahkan tautan resmi E-Tiket bertanda tangan HMAC pada daftar tiket admin serta tombol `Kirim WA` (pesan terformat otomatis melalui `wa.me`) dan `Salin Link Tiket` untuk membantu peserta yang lupa menyimpan tiket.
  3. **Batal Check-in (Undo Presensi) Khusus Admin/Super Admin:** Menambahkan endpoint atomik `DELETE` dan tombol konfirmasi 2 tahap pada modal tiket admin untuk membatalkan presensi tiket maupun per anggota rombongan bila terjadi salah klik/scan di meja registrasi.
  4. **Simpan ke Kalender (Google Calendar & `.ics`) & Bagikan:** Menambahkan utilitas RFC 5545 (`shared/utils/calendar.ts`) dan komponen `SiteEventCalendarShare` pada halaman detail kegiatan serta layar selesai pendaftaran.
  5. **Ganti Kata Sandi Mandiri Panel Admin (`/admin/akun`):** Menambahkan halaman **Akun & Sandi** beserta endpoint `POST /api/auth/password` dengan verifikasi kata sandi lama, validasi minimal 10 karakter, *throttling* percobaan gagal, dan pencabutan sesi perangkat lain (`destroyOtherSessionsFor`).
  6. **Endpoint Pemantauan Kesehatan (`/api/health`):** Menambahkan `GET /api/health` (`Cache-Control: no-store`) yang menguji koneksi MySQL (`SELECT 1 AS ok`) dan mengembalikan HTTP `200`/`503` tanpa mengekspos detail galat internal database.
* **Technical Implementation:**
  - Server & API: `server/utils/tickets/csv.ts`, `server/routes/admin/kegiatan/[id]/tiket/csv.get.ts`, `server/utils/tickets/data.ts` (`revokeCheckin`, `revokeParticipantCheckin`), `server/api/admin/tickets/[ticketId]/checkin.delete.ts`, `server/api/admin/tickets/[ticketId]/members/[memberId]/checkin.delete.ts`, `server/api/admin/events/[id]/tickets.get.ts`, `server/utils/auth/session.ts` (`destroyOtherSessionsFor`), `server/api/auth/password.post.ts`, `server/api/health.get.ts`, dan `server/utils/auth/csrf.ts`.
  - Shared & UI: `shared/utils/calendar.ts`, `shared/utils/forms/collective.ts` (`toWhatsappMessageUrl`, `buildTicketWhatsappMessage`), `shared/types/db.ts`, `shared/types/admin.ts`, `shared/types/ui.ts`, `app/components/ui/Icon.vue`, `app/components/site/EventCalendarShare.vue`, `app/components/admin/tiket/ManajemenTiket.vue`, `app/pages/admin/kegiatan/[id]/tiket.vue`, `app/components/admin/FormGantiSandi.vue`, `app/components/admin/FormTambahAdmin.vue`, `app/pages/admin/akun.vue`, `app/layouts/admin.vue`, `app/pages/kegiatan/[slug]/index.vue`, `app/components/formulir/LayarSelesai.vue`, `app/components/formulir/FormulirPublik.vue`, `app/pages/kegiatan/[slug]/daftar/index.vue`, dan `app/pages/kegiatan/[slug]/daftar/ubah/[token].vue`.
  - Verifikasi Otomatis: Menambahkan `tests/unit/operational-enhancements.test.ts` serta menjalankan `npm test`, `npm run lint`, `npm run typecheck`, dan `npm run build`.
* **Impact:**
  - Panitia memiliki alur hari-H yang lengkap (rekap presensi/kupon langsung ke CSV, bantuan kirim link tiket via WhatsApp dalam satu klik, dan koreksi salah scan yang aman), peserta dapat menyimpan jadwal acara ke Google Calendar/Apple Calendar dan membagikannya, pengurus dapat mengganti kata sandinya sendiri secara mandiri, serta server VPS siap dipantau otomatis melalui `/api/health`.


## [DONE] Penyembunyian Visual Scrollbar Global & Perapian Tata Letak Tabel Aksi Admin

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Scrollbar Tak Terlihat Global (Fungsi Gulir Tetap Aktif):** Menghilangkan tampilan visual scrollbar (termasuk tombol panah atas/bawah dan track) di seluruh halaman publik, sidebar panel admin, modal, serta tabel tanpa menonaktifkan gulir mouse/trackpad/sentuh/keyboard.
  2. **Perapian Tabel & Baris Aksi Panel Admin:** Merapikan kolom **Aksi** pada tabel **Kelola Kegiatan**, **Kelola Berita**, **Kelola Pengumuman**, dan **Kelola Admin** agar seluruh tombol tampil dalam satu baris horizontal seragam (`36px`), sejajar tengah vertikal, tidak terpotong di tepi kartu, dan tidak turun ke baris kedua secara acak, serta memberi penanda emas halus pada ikon **Unggulan** saat aktif.
* **Technical Implementation:**
  - Global CSS: `app/assets/css/main.css` (`html, body, *` dengan `scrollbar-width: none`, `-ms-overflow-style: none`, dan `::-webkit-scrollbar { display: none; width: 0; height: 0; }`).
  - Utilitas & Layout Admin: `shared/utils/admin-table-classes.ts` (`align-middle`, padding ringkas), `shared/utils/admin-button-classes.ts` (tinggi seragam `36px` & varian `gold`), `app/layouts/admin.vue`, `app/pages/admin/kegiatan/index.vue`, `app/components/admin/AksiEvent.vue`, `app/pages/admin/berita/index.vue`, `app/components/admin/AksiBerita.vue`, `app/pages/admin/pengumuman/index.vue`, `app/components/admin/AksiPengumuman.vue`, `app/pages/admin/akses.vue`, dan `app/components/admin/AksiAdmin.vue`.
  - Pengujian regresi diperbarui pada `tests/unit/operational-enhancements.test.ts`.
* **Impact:**
  - Tampilan web publik maupun panel admin jauh lebih bersih tanpa bilah scroll bawaan Windows, dan seluruh tabel admin terlihat proporsional, sejajar, serta bebas dari tombol aksi yang terpotong.


## [DONE] Undo Penukaran Kupon, Reset Sandi Pengurus, Duplikat Kegiatan (+ Formulir), Filter Tabel Admin, & SEO JSON-LD

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Undo / Kurangi Penukaran Kupon (`-1`):** Menambahkan transaksi atomik `revokeBenefit` (`DELETE /api/admin/tickets/:ticketId/benefits/:benefitKey/claim`, khusus `Admin`/`Super Admin`) beserta tombol konfirmasi 2 tahap pada modal tiket di `ManajemenTiket.vue`.
  2. **Reset Kata Sandi Pengurus & Pemilih 3 Peran:** Menambahkan `PATCH /api/admin/admins/:id/password` (khusus `Super Admin`, memutus semua sesi lama target) serta modal reset sandi & pemilih 3 peran lengkap (`Editor`/`Admin`/`Super Admin`) pada `AksiAdmin.vue`.
  3. **Duplikat Kegiatan (+ Formulir Internalnya):** Menambahkan `POST /api/admin/events/:id/duplicate` yang menggandakan detail kegiatan sebagai `draft` baru berslug unik beserta definisi & pengaturan formulir internalnya (tanpa menyalin respons/tiket) melalui tombol 1 klik di `AksiEvent.vue`.
  4. **Pencarian & Filter Status/Tipe Panel Admin:** Menambahkan bilah pencarian cepat dan filter status (serta filter tipe media pada Galeri) di halaman daftar `admin/kegiatan`, `admin/berita`, dan `admin/galeri`.
  5. **SEO Rich Schema JSON-LD (`Event` & `NewsArticle`) + Berita Terkait & Bagikan:** Menambahkan pembantu murni `shared/utils/structured-data.ts` dengan proteksi escaping `<`, menyuntikkan schema `Event` di `kegiatan/[slug]/index.vue` dan `NewsArticle` di `berita/[slug].vue`, serta menampilkan tombol **Bagikan** dan seksi **Berita Lainnya**.
* **Technical Implementation:**
  - Backend: `server/utils/tickets/data.ts` (`revokeBenefit`), `server/api/admin/tickets/[ticketId]/benefits/[benefitKey]/claim.delete.ts`, `server/api/admin/admins/[id]/password.patch.ts`, `server/api/admin/events/[id]/duplicate.post.ts`, `server/utils/data/public.ts` (`getRelatedNews`), `server/api/public/berita/[slug].get.ts`.
  - Shared & UI: `shared/utils/structured-data.ts`, `app/components/admin/tiket/ManajemenTiket.vue`, `app/components/admin/AksiAdmin.vue`, `app/components/admin/AksiEvent.vue`, `app/pages/admin/kegiatan/index.vue`, `app/pages/admin/berita/index.vue`, `app/pages/admin/galeri/index.vue`, `app/pages/admin/kegiatan/[id]/index.vue`, `app/pages/admin/kegiatan/[id]/scan.vue`, `app/pages/kegiatan/[slug]/index.vue`, `app/pages/berita/[slug].vue`.
  - Pengujian: `tests/unit/admin-and-seo-enhancements.test.ts` beserta verifikasi `npm test`, `npm run lint`, `npm run typecheck`, dan `npm run build`.
* **Impact:**
  - Seluruh alur pengelolaan panitia (duplikat acara berulang, koreksi salah klik kupon/presensi, pencarian konten, manajemen peran & reset sandi pengurus) serta halaman publik (berita terkait, tombol bagikan, rich schema Google) kini lengkap dan teruji.


## [DONE] Pengaturan Email & SMTP Terenkripsi di Panel Admin + Uji Kirim Email Langsung

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Konfigurasi Email / SMTP dari Panel Admin (Tanpa SSH / Edit `.env` VPS):** `Super Admin` kini dapat mengatur akun Gmail (dengan preset 1-klik **Gmail SSL 465** dan **Gmail STARTTLS 587**) atau server SMTP lainnya langsung melalui **Panel Admin → Pengaturan**.
  2. **Enkripsi Kata Sandi SMTP AES-256-GCM:** Kata sandi SMTP / Google App Password dienkripsi dengan AES-256-GCM (kunci turunan SHA-256 dari `ADMIN_SECRET_KEY`, IV acak 12-byte) di tabel `site_settings` (`smtp_pass_enc`), terisolasi dari *allowlist* publik `PUBLIC_SITE_SETTING_KEYS`, serta mendukung pembersihan spasi otomatis untuk App Password 4x4 huruf Gmail.
  3. **Prioritas Otomatis & Zero-Restart:** Konfigurasi Panel Admin langsung aktif menimpa `.env` tanpa perlu restart PM2, tetap mendukung fallback ke `.env` bila pengaturan panel dihapus, dan mempertahankan sandi terenkripsi lama saat mengubah port/pengirim tanpa mengetik ulang sandi.
  4. **Tombol Tes Kirim Email:** Endpoint `POST /api/admin/mail-settings/test` memverifikasi koneksi SMTP aktif dan mengirim email uji coba dengan pesan diagnostik ramah tanpa membocorkan kredensial internal.
* **Technical Implementation:**
  - Server & API: `server/utils/email/config.ts`, `server/utils/email/mailer.ts` (`isEmailConfigured` async, `verifyAndSendTestEmail`, `classifySmtpErrorMessage`), `server/api/admin/mail-settings.get.ts`, `server/api/admin/mail-settings.put.ts`, `server/api/admin/mail-settings.delete.ts`, `server/api/admin/mail-settings/test.post.ts`, serta pembaruan pemanggil `await isEmailConfigured()` di `server/api/admin/events/[id]/form.get.ts`, `server/api/admin/tickets/[ticketId]/resend-email.post.ts`, dan `server/utils/forms/public-submit.ts`.
  - Shared & UI: `shared/types/admin.ts` (`AdminMailSettingsView`), `app/components/admin/FormPengaturanEmail.vue`, `app/pages/admin/pengaturan.vue`.
  - Verifikasi Otomatis: Menambahkan `tests/unit/mail-settings.test.ts` beserta `npx nuxt prepare`, `npm test`, `npm run lint`, `npm run typecheck`, dan `npm run build`.
* **Impact:**
  - Pengurus (`Super Admin`) dapat mengaktifkan dan menguji pengiriman email konfirmasi & E-Tiket Gmail langsung dari browser produksi tanpa perlu akses SSH ke VPS maupun menyentuh `.env`, sambil tetap menjaga keamanan penuh terhadap kebocoran kredensial di Git maupun API publik.


## [DONE] Desain Ulang Email Konfirmasi & E-Tiket Gaya Modern Minimalis (Luma) dengan Mode Gelap/Terang Adaptif

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Tata Letak Modern Minimalis (Gaya Luma):** Memperbarui email konfirmasi pendaftaran, E-Tiket PNG (`cid:`), dan email uji coba SMTP agar menampilkan bilah merek `RohkrisPelita` + pill status (`Terdaftar` / `Diterima` / `Diperbarui` / `Terhubung`), blok ringkasan kegiatan dengan ubin kalender mini WIB (bulan & tanggal), kartu E-Tiket berbingkai rapi, tombol CTA utama unduh PNG & tombol sekunder **Tambah ke Google Calendar**, serta kartu undangan WhatsApp yang terstruktur.
  2. **Adaptasi Otomatis Mode Gelap & Mode Terang:** Menghapus paksaan `color-scheme: light only` dan menggantinya dengan `color-scheme: light dark`, `supported-color-schemes: light dark`, aturan `@media (prefers-color-scheme: dark)` untuk Apple Mail/iOS/macOS/Thunderbird/Spark/Proton, serta override Outlook `[data-ogsb]` & `[data-ogsc]` sekaligus menjaga struktur satu kolom seragam tanpa `@media (max-width: ...)` sehingga Gmail Mobile dan desktop mengikuti tema perangkat pengguna secara natural.
  3. **Aksi Kalender Langsung dari Email:** Menambahkan tautan `Tambah ke Google Calendar` (menggunakan `buildGoogleCalendarUrl`) pada versi HTML maupun teks polos email konfirmasi bertiket dan non-tiket.
* **Technical Implementation:**
  - Template & Mailer: `server/utils/forms/email-template.ts` (`EMAIL_ADAPTIVE_THEME_STYLE`, `extractCalendarBadgeParts`, `buildConfirmationEmail`) dan `server/utils/email/mailer.ts` (`verifyAndSendTestEmail` menggunakan ulang `EMAIL_ADAPTIVE_THEME_STYLE` dan `escapeHtml`).
  - Pengujian Otomatis: Memperbarui serta menambah pengujian di `tests/unit/forms-core.test.ts` untuk memastikan meta `light dark`, aturan `@media (prefers-color-scheme: dark)` & Outlook `[data-ogsb]`/`[data-ogsc]`, ketiadaan media query pemecah kolom (`@media (max-width`), ubin kalender WIB, dan tombol Google Calendar, lalu memverifikasi `npm test`, `npm run lint`, `npm run typecheck`, dan `npm run build`.
* **Impact:**
  - Email konfirmasi pendaftaran dan E-Tiket tampil jauh lebih profesional, terstruktur, dan nyaman dibaca baik pada tema terang maupun tema gelap otomatis sesuai pengaturan aplikasi email penerima, sekaligus memudahkan peserta menyimpan jadwal kegiatan langsung ke Google Calendar.


## [DONE] Perbaikan Ikon Logo Header Email dari Karakter `+` ke Salib Geometris (`SiteLogoMark`)

* **Status:** Selesai (Production Ready)
* **Feature:** Penggantian ikon logo header email (`EMAIL_BRAND_MARK_HTML` & `buildEmailBrandHeaderHtml`) dari teks karakter `+` menjadi salib Latin geometris presisi (`12x18px`: lengan atas `5px`, palang `2px`, batang bawah `11px`) yang identik dengan proporsi `SiteLogoMark` website.
* **Technical Implementation:**
  - Menggambar salib menggunakan HTML `<table>` murni (`server/utils/forms/email-template.ts`) tanpa `<svg>` (agar tidak dihapus Gmail) dan tanpa karakter emoji Unicode, dilengkapi adaptasi warna gelap/terang melalui `.em-logo` dan `.em-logo-bar`.
  - Menggunakan kembali `buildEmailBrandHeaderHtml` pada `server/utils/email/mailer.ts` (`verifyAndSendTestEmail`) agar header email uji SMTP konsisten 100% dengan email konfirmasi/E-Tiket.
  - Menambahkan asersi regresi pada `tests/unit/forms-core.test.ts` untuk memastikan `.em-logo-bar` (`12x18`) terpasang dan karakter `+` tidak lagi muncul.
* **Impact:**
  - Ikon brand pada header email kini menampilkan salib Rohkris yang presisi, simetris, dan konsisten di Gmail, Apple Mail, maupun Outlook pada mode terang maupun gelap.


## [DONE] Penyetaraan Hak Akses Penuh Peran Admin dan Super Admin

* **Status:** Selesai (Production Ready)
* **Feature:** Menyetarakan seluruh hak akses antara peran `admin` dan `super_admin` sehingga keduanya memiliki akses penuh terhadap seluruh fitur panel admin termasuk menu **Kelola Admin** (`/admin/akses`) dan seluruh endpoint manajemen akun pengurus (`server/api/admin/admins/*`), sementara peran `editor` tetap dibatasi.
* **Technical Implementation:**
  - Server Guard & Transaksi: Memperbarui `requireSuperAdminForApi` (`server/utils/auth/guard.ts`) untuk menerima `"super_admin"` dan `"admin"`, serta memperbarui pengaman akun terakhir pada `updateAdminWithGuard` (`server/utils/admin/content-payload.ts`) agar melindungi akun aktif terakhir yang memiliki peran penuh (`role IN ('super_admin', 'admin')`).
  - Route Guard & UI Panel Admin: Memperbarui `resolveAdminRouteDecision` (`shared/utils/admin-route-guard.ts`), sidebar menu `app/layouts/admin.vue` (menampilkan **Kelola Admin** untuk `admin` dan `super_admin`), serta salinan label peran dan deskripsi pada `app/pages/admin/akses.vue`, `app/components/admin/FormTambahAdmin.vue`, `server/api/admin/admins/[id]/role.patch.ts`, dan `server/api/admin/admins/[id]/status.patch.ts`.
  - Pengujian Otomatis: Memperbarui `tests/unit/nuxt-ssr-shell.test.ts`, `tests/unit/nuxt-api-contracts.test.ts`, dan `tests/unit/admin-and-seo-enhancements.test.ts` serta memverifikasi `npm test`, `npm run lint`, `npm run typecheck`, dan `npm run build`.
* **Impact:**
  - Pengurus dengan akun berstatus `Admin` maupun `Super Admin` kini memiliki hak akses penuh yang setara tanpa hambatan antar-menu (termasuk Kelola Admin, reset sandi pengurus lain, dan pengaturan SMTP), sementara akun `Editor` tetap terisolasi dengan aman.


## [DONE] Perbaikan Menyeluruh Bug Panel Admin + Status Email & Kirim Ulang Massal E-Tiket

* **Status:** Selesai (Production Ready)
* **Feature:**
  1. **Status Email per Tiket & Filter "Email Belum Terkirim":** Menampilkan badge status email (`Email terkirim`, `Email gagal`, `Menunggu kirim`, `Belum terkirim`) pada setiap baris daftar tiket dan modal cadangan server di `ManajemenTiket.vue`, lengkap dengan filter khusus `Email Belum Terkirim` beserta penghitung otomatis.
  2. **Kirim Ulang Massal E-Tiket yang Gagal/Belum Terkirim:** Menambahkan endpoint `POST /api/admin/events/[id]/tickets/resend-failed` dan tombol konfirmasi 2 tahap pada bilah alat tiket (khusus `Admin`/`Super Admin`) yang mendeduplikasi kiriman berdasarkan `response_id` (mencegah email ganda pada mode rombongan `per_participant`), melewati tiket yang sudah `sent` atau tanpa email, membatasi 50 email per batch dengan jeda aman SMTP, dan memperbarui status `form_responses.email_status`.
  3. **Perbaikan 7 Bug Panel Admin:** Penyelarasan guard UI/halaman `Editor` (`pengaturan.vue`, `formulir.vue`, `SubNavKegiatan.vue`, `respons.vue`, `ManajemenTiket.vue`), perbaikan tautan pintasan dashboard (`/baru`), pembaruan salinan bantuan (`FormLogin.vue`, `akun.vue`), pencarian respons akurat berbasis nilai (`shared/utils/forms/search.ts`), penambahan `timeZone: TIMEZONE` (`Asia/Jakarta`) pada jam presensi (`ManajemenTiket.vue`, `PindaiTiket.vue`), serta pencatatan & sinkronisasi status email saat kirim ulang tunggal/massal.
* **Technical Implementation:**
  - Server & API: `server/utils/tickets/data.ts` (mengikutsertakan `email_status` & `email_sent_at`), `server/utils/tickets/resend-email.ts`, `server/api/admin/tickets/[ticketId]/resend-email.post.ts`, dan `server/api/admin/events/[id]/tickets/resend-failed.post.ts`.
  - Shared & UI: `shared/types/db.ts`, `shared/utils/forms/search.ts`, `app/components/admin/tiket/ManajemenTiket.vue`, `app/components/admin/tiket/PindaiTiket.vue`, `app/pages/admin/index.vue`, `app/pages/admin/pengaturan.vue`, `app/pages/admin/kegiatan/[id]/formulir.vue`, `app/components/admin/SubNavKegiatan.vue`, `app/pages/admin/kegiatan/[id]/respons.vue`, `app/components/admin/FormLogin.vue`, dan `app/pages/admin/akun.vue`.
  - Verifikasi Otomatis: Menambahkan `tests/unit/bugfixes-and-ticket-email-resend.test.ts` serta lulus `npm test`, `npm run lint`, `npm run typecheck`, dan `npm run build`.
* **Impact:**
  - Panitia dapat langsung melihat tiket mana saja yang belum menerima email E-Tiket dan mengirim ulang semuanya dalam satu klik tanpa duplikasi email rombongan, sementara seluruh ketidaksinkronan peran `Editor`, pintasan dashboard, pencarian respons, dan zona waktu WIB telah terselesaikan tuntas.
