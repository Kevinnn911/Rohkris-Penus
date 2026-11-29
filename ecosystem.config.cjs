// File: ecosystem.config.cjs
// Konfigurasi PM2 untuk menjalankan server produksi Nuxt 4 (Nitro node-server) di VPS.
//
// Catatan env: Node.js >=20.19 mendukung `--env-file-if-exists` sehingga
// variabel pada `.env` dan `.env.local` (DATABASE_*, ADMIN_SECRET_KEY,
// NUXT_PUBLIC_SITE_URL, UPLOAD_DIR, FORM_UPLOAD_DIR, SMTP_*) otomatis dimuat ke proses PM2.
// Alternatif lain: jalankan manual dengan
// `node --env-file-if-exists=.env --env-file-if-exists=.env.local .output/server/index.mjs`
// atau arahkan `env_file` / Environment systemd sebelum memulai PM2.

module.exports = {
  apps: [
    {
      name: "rohkris-web",
      script: ".output/server/index.mjs",
      exec_mode: "fork",
      instances: 1,
      node_args: "--env-file-if-exists=.env --env-file-if-exists=.env.local",
      max_memory_restart: "512M",
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: "production",
        NITRO_PORT: 3000,
        NITRO_HOST: "127.0.0.1",
      },
      env_production: {
        NODE_ENV: "production",
        NITRO_PORT: 3000,
        NITRO_HOST: "127.0.0.1",
      },
    },
  ],
};
