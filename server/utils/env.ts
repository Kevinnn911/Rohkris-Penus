// File: server/utils/env.ts

/**
 * Akses environment variable yang aman dan terdokumentasi.
 *
 * PENTING - klasifikasi variabel (lihat .env.example dan README):
 *  - NUXT_PUBLIC_* : boleh terbaca di browser. Jangan pernah isi rahasia di sini.
 *  - DATABASE_*    : HANYA server. Tidak pernah diimpor dari komponen client.
 *  - ADMIN_SECRET_KEY : Kunci UUID rahasia untuk gerbang panel admin.
 */

export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/** Konfigurasi MySQL dari env. Melempar error yang jelas bila belum lengkap. */
export function getDatabaseConfig(): DatabaseConfig {
  const fromUrl = parseDatabaseUrl(process.env.DATABASE_URL);
  if (fromUrl) return fromUrl;

  const host = process.env.DATABASE_HOST;
  const user = process.env.DATABASE_USER;
  const database = process.env.DATABASE_NAME;

  if (!host || !user || !database) {
    throw new Error(
      "Konfigurasi database belum lengkap. Salin .env.example menjadi .env.local " +
        "lalu isi DATABASE_HOST, DATABASE_USER, DATABASE_PASSWORD, dan DATABASE_NAME. " +
        "Lihat README bagian \u201cMenyiapkan database MySQL\u201d.",
    );
  }

  return {
    host,
    port: Number(process.env.DATABASE_PORT ?? 3306) || 3306,
    user,
    password: process.env.DATABASE_PASSWORD ?? "",
    database,
  };
}

function parseDatabaseUrl(raw: string | undefined): DatabaseConfig | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "mysql:") return null;
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ""),
    };
  } catch {
    return null;
  }
}

/** True bila env database tersedia - dipakai untuk menampilkan pesan setup yang ramah. */
export function isDatabaseConfigured(): boolean {
  return Boolean(
    parseDatabaseUrl(process.env.DATABASE_URL) ||
      (process.env.DATABASE_HOST && process.env.DATABASE_USER && process.env.DATABASE_NAME),
  );
}

/** URL dasar situs untuk metadata SEO/Open Graph dan sitemap. */
export function getSiteUrl(): string {
  // `||` (bukan `??`): baris env yang dikosongkan di .env terbaca sebagai string kosong
  // dan harus dianggap "tidak diisi".
  const raw =
    process.env.NUXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined) ||
    (process.env.NODE_ENV === "production"
      ? "https://rohkrissmkpluspnb.biz.id"
      : "http://localhost:3000");

  return raw.replace(/\/+$/, "");
}

/**
 * Folder penyimpanan berkas unggahan (poster & dokumentasi).
 * Default: "<folder aplikasi>/storage/uploads". Di VPS/hosting sebaiknya diarahkan
 * ke folder di luar folder build agar tidak terhapus saat deploy ulang.
 */
export function getUploadDir(): string {
  return process.env.UPLOAD_DIR?.trim() || `${process.cwd()}/storage/uploads`;
}

/**
 * Kunci rahasia/UUID untuk mengakses gerbang login panel admin.
 * Mencegah siapapun mengakses /admin atau /admin/login tanpa kunci otorisasi.
 * Fail-closed: Mengembalikan string kosong bila tidak dikonfigurasi di environment.
 */
export function getAdminSecretKey(): string {
  return process.env.ADMIN_SECRET_KEY?.trim() || "";
}

/**
 * Folder PRIVAT untuk berkas unggahan peserta formulir internal.
 * Default: "<folder aplikasi>/storage/form-uploads". Folder ini TIDAK boleh
 * berada di dalam UPLOAD_DIR (yang disajikan publik lewat /uploads) -
 * server/utils/forms/storage.ts menolak bekerja bila keduanya bertumpuk.
 */
export function getFormUploadDir(): string {
  return process.env.FORM_UPLOAD_DIR?.trim() || `${process.cwd()}/storage/form-uploads`;
}

/** Konfigurasi pengiriman email konfirmasi formulir. */
export type MailConfig =
  | { transport: "smtp"; host: string; port: number; secure: boolean; user: string; pass: string; from: string }
  | { transport: "sendmail"; path: string; from: string };

/**
 * Membaca konfigurasi email dari env. Null bila belum lengkap - fitur
 * "kirim salinan jawaban" otomatis dinonaktifkan.
 *   MAIL_TRANSPORT=smtp     -> SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS
 *   MAIL_TRANSPORT=sendmail -> SENDMAIL_PATH (bawaan /usr/sbin/sendmail)
 *   MAIL_FROM wajib untuk keduanya.
 */
export function getMailConfig(): MailConfig | null {
  const from = process.env.MAIL_FROM?.trim();
  const transport = (process.env.MAIL_TRANSPORT?.trim() || "smtp").toLowerCase();
  if (!from) return null;
  if (transport === "sendmail") {
    return { transport: "sendmail", path: process.env.SENDMAIL_PATH?.trim() || "/usr/sbin/sendmail", from };
  }
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS ?? "";
  if (!host || !user || !pass) return null;
  const port = Number(process.env.SMTP_PORT?.trim() || "465");
  const secureRaw = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure = secureRaw ? secureRaw === "true" || secureRaw === "1" : port === 465;
  return { transport: "smtp", host, port: Number.isFinite(port) ? port : 465, secure, user, pass, from };
}
