# Portal Resmi Pemerintah Kota Sukabumi

Aplikasi web portal informasi publik dan Sistem Manajemen Konten (CMS) internal berbasis *Role-Based Access Control* (RBAC) untuk **Dinas Komunikasi dan Informatika (Diskominfo) Pemerintah Kota Sukabumi**. Dibangun menggunakan Next.js App Router dan PostgreSQL.

---

## Fitur Utama

### 1. Halaman Publik
- **Berita Daerah:** Publikasi berita pemerintah kota dengan kategorisasi, pencarian, dan dukungan arsip berita warisan.
- **Pengumuman:** Informasi resmi beserta nomor pengumuman, gambar pratinjau, dan lampiran dokumen.
- **Profil Kota:** Halaman informasi profil pemerintahan, sejarah, pimpinan daerah, serta data kewilayahan yang dapat dikelola dinamis.
- **Transparansi:** Direktori dokumen publik (PDF) untuk keterbukaan informasi pemerintahan.
- **Banner Kegiatan:** *Carousel* banner acara dan informasi prioritas di halaman beranda.

### 2. Panel CMS Internal
- **Kontrol Akses Berbasis Peran (RBAC):**
  - `SUPER_ADMIN`: Pengelolaan penuh seluruh modul CMS, pengaturan beranda & profil kota, pengumuman, transparansi, banner, dan manajemen pengguna.
  - `ADMIN_BERITA`: Peninjauan, penyuntingan, penerbitan/penurunan berita, serta pengelolaan master kategori berita.
  - `ADMIN_PENGUMUMAN`: Pengelolaan modul Pengumuman resmi dan katalog Transparansi Dokumen Daerah.
  - `REPORTER`: Penyusunan draf berita pribadi, pengajuan naskah ke redaksi, serta penarikan kembali naskah sebelum diterbitkan.
- **Dashboard Analitik GA4:** Statistik pengunjung dan daftar berita terpopuler terintegrasi dengan Google Analytics 4 Data API (dengan mode *fallback* apabila kredensial GA4 belum dikonfigurasi).
- **Keamanan Sesi & Sandi:** Autentikasi berbasis *cookie* `httpOnly` (hash token SHA-256), pembatasan percobaan gagal (*rate limiting* 5 percobaan per 15 menit), rotasi kata sandi wajib berkala (bawaan 30 hari) beserta pencegahan penggunaan ulang riwayat sandi, sanitasi konten HTML, validasi *magic bytes* unggahan, serta *HTTP security headers* dan *Content Security Policy* (CSP).

---

## Tech Stack

| Komponen | Teknologi | Versi (`package.json`) |
| :--- | :--- | :--- |
| **Framework Utama** | Next.js (App Router) | `^16.4.6` |
| **UI Library** | React & React DOM | `^19.3.1` |
| **Bahasa Pemrograman** | TypeScript | `5.7.3` |
| **Styling** | Tailwind CSS | `^4.3.5` |
| **Database** | PostgreSQL (`pg`) | `^8.23.1` |
| **Rich Text Editor** | TipTap | `^3.35.0` |
| **Analitik** | Google Analytics 4 Data API (`@google-analytics/data`) | `^7.3.0` |
| **Pengujian E2E** | Playwright (`@playwright/test`) | `^1.65.1` |

---

## Struktur Direktori Utama

```text
.
├── app/          # Rute Next.js App Router: halaman publik (public), panel CMS (admin & reporter), autentikasi, dan endpoint API
├── components/   # Komponen antarmuka reusable (UI dasar, editor teks TipTap, filter berita, galeri, modal)
├── lib/          # Logika bisnis, koneksi pool PostgreSQL, autentikasi, otorisasi RBAC, sanitasi, analitik GA4, dan server actions
├── migrations/   # Berkas migrasi skema database SQL berurutan (001 s.d. 014)
├── scripts/      # Skrip CLI operasional (seeding akun awal, pemulihan darurat Super Admin, dan migrasi pendukung)
├── e2e/          # Pengujian end-to-end otomatis menggunakan Playwright untuk autentikasi, RBAC, dan modul CMS
├── docs/         # Dokumentasi teknis dan operasional (Deployment, Skema Database & ERD, Buku Panduan Pengguna)
└── public/       # Aset statis publik, gambar bawaan, berkas unggahan lokal, dan direktori arsip media
```

---

## Panduan Mulai Cepat (Quick Start — Localhost)

### Prasyarat
- **Node.js** `>= 22.15.0` (disarankan **Node.js 22 LTS** atau **24 LTS**)
- **pnpm** (v9 / v10)
- **PostgreSQL** (14 / 15 / 16)

### Langkah Menjalankan Secara Lokal

1. **Instal dependensi proyek:**
   ```bash
   pnpm install --frozen-lockfile
   ```

2. **Konfigurasi variabel lingkungan:**
   Salin templat konfigurasi lingkungan lalu sesuaikan kredensial PostgreSQL lokal Anda pada `.env.local`:
   ```bash
   cp .env.example .env.local
   ```

3. **Jalankan migrasi database dan *seeding* awal:**
   Jalankan seluruh skrip migrasi SQL serta inisialisasi data awal (`pnpm run seed:users`). Lihat urutan migrasi lengkap dan prasyarat database pada [Panduan Instalasi & Deployment](docs/DEPLOYMENT.md).

4. **Jalankan server pengembangan:**
   ```bash
   pnpm dev
   ```
   Akses halaman publik di `http://localhost:3000` dan panel masuk CMS melalui masing-masing URL gerbang peran sesuai variabel `LOGIN_PATH_SUPER_ADMIN`, `LOGIN_PATH_ADMIN_BERITA`, `LOGIN_PATH_ADMIN_PENGUMUMAN`, dan `LOGIN_PATH_REPORTER` di `.env.local` (rute `/login` sengaja mengembalikan HTTP `404`).

---

## Daftar Perintah Penting (`package.json`)

| Perintah | Deskripsi |
| :--- | :--- |
| `pnpm dev` | Menjalankan server pengembangan Next.js secara lokal |
| `pnpm build` | Melakukan kompilasi dan build aplikasi untuk lingkungan produksi |
| `pnpm start` | Menjalankan server produksi Next.js dari hasil build |
| `pnpm run seed:users` | Menyiapkan tabel autentikasi, *backfill* data berita warisan, dan membuat akun awal RBAC |
| `pnpm run seed:settings` | Membuat tabel `public.site_settings` dan mengisi konfigurasi bawaan beranda/header/footer |
| `pnpm run reset:superadmin` | Pemulihan darurat kata sandi akun `SUPER_ADMIN` melalui terminal server (CLI) |
| `pnpm run reset:totp` | Pemulihan darurat menonaktifkan Google Authenticator (TOTP) akun `SUPER_ADMIN` melalui CLI |
| `pnpm run test:e2e` | Menjalankan seluruh rangkaian pengujian *end-to-end* Playwright |
| `pnpm run test:e2e:ui` | Menjalankan pengujian Playwright dalam mode antarmuka interaktif (UI) |

---

## Dokumentasi Teknis & Operasional

Seluruh rincian instalasi server, arsitektur basis data, dan panduan penggunaan harian tersedia pada direktori `docs/`:

| Dokumen | Cakupan Pembahasan |
| :--- | :--- |
| [Panduan Instalasi & Deployment](docs/DEPLOYMENT.md) | Prasyarat server VPS, konfigurasi `.env`, urutan migrasi, Nginx/PM2, aktivasi GA4, *backup*, dan pemulihan darurat |
| [Dokumentasi Skema Database & ERD](docs/DATABASE.md) | Arsitektur database, diagram ERD Mermaid, kamus data, indeks, dan catatan arsip warisan |
| [Buku Panduan Pengguna (User Manual)](docs/USER_MANUAL.md) | Panduan operasional harian CMS lengkap untuk peran `REPORTER`, `ADMIN_BERITA`, `ADMIN_PENGUMUMAN`, dan `SUPER_ADMIN` |

---

## Catatan Keamanan Repositori

- **Lindungi Berkas Sensitif:** Jangan pernah melakukan *commit* pada berkas `.env.local`, berkas `.env` produksi, berkas kunci JSON *Service Account* Google Analytics 4 (`*service-account*.json`, `google-credentials*.json`), maupun kredensial lainnya ke repositori Git.
- **Penggantian Kata Sandi Bawaan:** Segera ganti seluruh kata sandi akun awal hasil *seeding* segera setelah instalasi selesai melalui menu **Pengaturan Profil** atau **Manajemen User**.
- **Operasional Produksi:** Jangan menjalankan opsi `--reset` pada skrip `seed:users` di server produksi. Untuk prosedur pemulihan darurat `SUPER_ADMIN` dan pengamanan server, ikuti panduan pada [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
