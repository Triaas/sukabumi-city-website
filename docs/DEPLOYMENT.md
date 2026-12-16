# Panduan Instalasi, Konfigurasi, dan Deployment

**Portal Resmi Pemerintah Kota Sukabumi**  
Dokumen Serah Terima Teknis — Dinas Komunikasi dan Informatika (Diskominfo) Kota Sukabumi

---

## 1. Ringkasan Sistem & Tech Stack

Portal Resmi Pemerintah Kota Sukabumi merupakan aplikasi web *full-stack* berbasis Next.js App Router yang menyediakan portal informasi publik (berita, pengumuman, profil kota, dokumen transparansi, banner kegiatan) sekaligus panel CMS internal dengan kontrol akses berbasis peran (*Role-Based Access Control* / RBAC: `SUPER_ADMIN`, `ADMIN_BERITA`, `ADMIN_PENGUMUMAN`, dan `REPORTER`).

| Komponen | Teknologi / Versi (dari `package.json`) | Keterangan |
| :--- | :--- | :--- |
| **Framework Utama** | Next.js `^16.4.6` (App Router) | Mendukung Server Components, Server Actions, dan `proxy.ts` |
| **UI Library** | React `^19.3.1`, React DOM `^19.3.1` | Antarmuka publik dan panel admin |
| **Bahasa** | TypeScript `5.7.3` | Pemeriksaan tipe aktif saat build (`ignoreBuildErrors: false`) |
| **Styling & Komponen** | Tailwind CSS `^4.3.5`, `@base-ui/react ^1.9.0`, `lucide-react ^1.79.0`, `swiper ^14.4.0` | Desain responsif dan komponen interaktif |
| **Rich Text Editor** | TipTap `^3.35.0` (`starter-kit`, `image`, `link`, `table`, `underline`, `placeholder`) | Editor artikel berita, pengumuman, dan profil kota |
| **Database** | PostgreSQL (`pg ^8.23.1`) | Koneksi *pooling* maksimal 10 koneksi per proses (`lib/db/pool.ts`) |
| **Keamanan & Autentikasi** | `bcryptjs ^3.0.3` (12 *salt rounds*), `sanitize-html ^2.18.2`, `otpauth ^9.6.0`, `qrcode ^1.5.4`, `nodemailer ^10.6.4`, sesi token SHA-256 (`sukabumi_session`) | *Rate limiting* in-memory (5 percobaan / 15 menit untuk login, ubah sandi, setup TOTP, dan reset sandi), verifikasi *step-up* TOTP terenkripsi AES-256-GCM, serta reset sandi mandiri via email SMTP |
| **Dokumen PDF & Aksesibilitas** | `pdfjs-dist ^6.5.438`, Web Speech API (*Text-to-Speech*) | Pratinjau dokumen PDF Transparansi & pembaca suara bawaan di portal publik |
| **Analitik** | Google Analytics 4 Data API (`@google-analytics/data ^7.3.0`) & tag `gtag.js` opsional | Statistik pengunjung & berita populer di Dashboard Admin (disertai penanda mode simulasi bila belum terhubung) |
| **Pengujian E2E** | Playwright (`@playwright/test ^1.65.1`) | Pengujian otomatis alur autentikasi, RBAC, dan CMS |

### Catatan Konfigurasi Aplikasi Penting (`next.config.mjs` & `proxy.ts`)
- **Optimasi Gambar (`images.unoptimized: true`)**: Next.js Image Optimization dinonaktifkan agar gambar lokal (`public/uploads/...`, `public/images/...`) maupun arsip media lama (`public/wp-content/uploads/...`) disajikan langsung tanpa transformasi server.
- **Batas Payload Server Actions (`bodySizeLimit: '26mb'`)**: Disesuaikan agar unggahan dokumen PDF Transparansi hingga **25 MB** beserta metadata formulir dapat diproses tanpa terpotong.
- **Security Headers & CSP (`next.config.mjs`)**:
  - `X-Powered-By` dinonaktifkan (`poweredByHeader: false`).
  - Header keamanan aktif di seluruh rute: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, dan `Content-Security-Policy` (mengizinkan widget Komdigi `https://widget.komdigi.go.id`, Google Fonts, embed YouTube, serta portal layanan Pemkot/Pemprov terkait pada `frame-src`).
  - Pada mode produksi (`NODE_ENV=production`), header `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`) dan atribut cookie sesi `Secure` aktif secara otomatis.
- **Proteksi Rute, Gerbang Login Terpisah, & Berkas Warisan (`proxy.ts`)**:
  - Memetakan 4 gerbang login acak per peran (`LOGIN_PATH_SUPER_ADMIN`, `LOGIN_PATH_ADMIN_BERITA`, `LOGIN_PATH_ADMIN_PENGUMUMAN`, `LOGIN_PATH_REPORTER`) beserta rute lupa kata sandinya (`/<slug>/lupa-sandi`) secara internal melalui rewrite terpercaya.
  - Memblokir akses langsung ke `/login`, `/lupa-sandi`, `/portal-gate/*`, serta rute terproteksi `/admin/:path*`, `/reporter/:path*`, dan `/ganti-sandi-wajib/:path*` tanpa cookie sesi `sukabumi_session` dengan respons HTTP `404`.
  - Memblokir akses langsung (HTTP `404`) terhadap ekstensi berkas sensitif (`.log`, `.php`, `.json`, `.dat`, `.mmdb`, `.htaccess`, `.sql`, `.txt`) di dalam direktori arsip lama `/wp-content/uploads/:path*`.
- **Halaman 404 Terpadu Mandiri (`app/not-found.tsx` & `components/NotFoundView.tsx`)**:
  - Seluruh respons `404` (baik rute publik tidak ditemukan, detail berita/pengumuman/slug tidak ada, maupun blokir gerbang/rute terproteksi dari `proxy.ts`) dirender menggunakan satu tampilan 404 mandiri terpadu tanpa navbar maupun footer publik.

---

## 2. Prasyarat Server & Perangkat Lunak

Pastikan server VPS/Linux produksi maupun mesin pengembangan memenuhi spesifikasi perangkat lunak berikut:

| Perangkat Lunak | Versi Disarankan | Catatan Teknis |
| :--- | :--- | :--- |
| **Sistem Operasi Server** | Ubuntu Server 22.04 LTS / 24.04 LTS (Linux 64-bit) | Sistem berkas Linux bersifat *case-sensitive* terhadap nama berkas/gambar |
| **Node.js** | **Node.js 22 LTS** (minimal `>= 22.15.0`) atau **Node.js 24 LTS** | **Wajib** mendukung flag `--experimental-strip-types` dan `registerHooks` (`node:module`, tersedia sejak Node 22.15.0) yang digunakan oleh skrip `seed:users`, `seed:settings`, `reset:superadmin`, dan `reset:totp` |
| **Package Manager** | **pnpm** (v9 / v10 LTS) | Aktifkan melalui `corepack enable && corepack prepare pnpm@latest --activate` |
| **Database** | **PostgreSQL 14 / 15 / 16** | Mendukung tipe `JSONB`, `TIMESTAMPTZ`, dan `ENUM` |
| **Web Server / Reverse Proxy** | **Nginx** + **Certbot** (Let's Encrypt / Sertifikat SSL resmi Pemkot) | Wajib HTTPS di produksi agar cookie sesi `Secure` dan HSTS berfungsi |
| **Process Manager** | **PM2** (`npm install -g pm2`) | Menjaga proses Next.js tetap berjalan di latar belakang dan otomatis menyala saat server reboot |

---

## 3. Instalasi Proyek & Konfigurasi Environment (`.env`)

### 3.1. Kloning Repositori & Instalasi Dependensi

```bash
# 1. Kloning repositori ke direktori aplikasi (contoh: /var/www/sukabumi-city-website)
git clone <URL_REPOSITORI_GIT> /var/www/sukabumi-city-website
cd /var/www/sukabumi-city-website

# 2. Instal seluruh dependensi sesuai lockfile
pnpm install --frozen-lockfile

# 3. Salin template variabel lingkungan
cp .env.example .env.local
```

> **Catatan Prioritas Berkas `.env`**: Next.js dan skrip CLI proyek membaca konfigurasi dengan urutan prioritas: *environment variable* sistem/shell > `.env.local` > `.env`. Untuk server VPS produksi, disarankan menyimpan konfigurasi di `.env.local` (atau `.env.production.local`) dengan izin akses terbatas (`chmod 600 .env.local`).

### 3.2. Daftar Variabel Lingkungan

| Nama Variabel | Status | Contoh Placeholder | Fungsi & Perilaku |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | Opsional* | `postgresql://db_user:sandi_kuat@db.example.internal:5432/db_smi_prod?sslmode=require` | *Connection string* PostgreSQL utama. Jika diisi, variabel `DB_*` di bawahnya diabaikan. |
| `DB_HOST` | Opsional* | `localhost` | Host server PostgreSQL (*fallback* jika `DATABASE_URL` kosong). Default: `localhost`. |
| `DB_PORT` | Opsional* | `5432` | Port PostgreSQL. Default: `5432`. |
| `DB_USER` | Opsional* | `postgres` | Nama pengguna PostgreSQL. Default: `postgres`. |
| `DB_PASSWORD` | Wajib* | `ganti_dengan_sandi_db_kuat` | Kata sandi pengguna PostgreSQL (*wajib* jika memakai mode `DB_*`). |
| `DB_NAME` | Opsional* | `db_smi_temp` | Nama database PostgreSQL. Default: `db_smi_temp`. |
| `PASSWORD_EXPIRY_DAYS` | Opsional | `30` | Masa berlaku kata sandi akun admin/reporter dalam satuan hari sebelum pengguna diwajibkan mengganti sandi. Default: `30`. |
| `TOTP_ENCRYPTION_KEY` | Wajib (TOTP) | `64_karakter_hex_acak` | Kunci enkripsi **AES-256-GCM** (64 karakter hex / 32 byte acak) untuk menyimpan *secret* Google Authenticator (TOTP). Buat dengan: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |
| `LOGIN_PATH_SUPER_ADMIN` | Disarankan (Prod) | `isi_slug_acak_super_admin` | Slug URL gerbang masuk acak khusus peran `SUPER_ADMIN` (1 segmen, 4-64 karakter huruf kecil/angka/`-`/`_`, unik dan tidak menabrak rute sistem). |
| `LOGIN_PATH_ADMIN_BERITA` | Disarankan (Prod) | `isi_slug_acak_admin_berita` | Slug URL gerbang masuk acak khusus peran `ADMIN_BERITA` (unik dari peran lain). |
| `LOGIN_PATH_ADMIN_PENGUMUMAN` | Disarankan (Prod) | `isi_slug_acak_admin_pengumuman` | Slug URL gerbang masuk acak khusus peran `ADMIN_PENGUMUMAN` (unik dari peran lain). |
| `LOGIN_PATH_REPORTER` | Disarankan (Prod) | `isi_slug_acak_reporter` | Slug URL gerbang masuk acak khusus peran `REPORTER` (unik dari peran lain). |
| `APP_URL` | **Wajib (Prod)** | `https://sukabumikota.go.id` | URL publik resmi aplikasi untuk menyusun tautan reset kata sandi email (`/reset-sandi?token=...`), `robots.txt`, `sitemap.xml`, dan OpenGraph. Wajib diisi di produksi guna mencegah *Host Header Poisoning*. Default lokal: `http://localhost:3000`. |
| `SMTP_HOST` | Opsional** | `mail.sukabumikota.go.id` | Host server SMTP instansi untuk mengirim email reset kata sandi mandiri. |
| `SMTP_PORT` | Opsional** | `587` | Port server SMTP (`587` untuk STARTTLS atau `465` untuk SSL/TLS). Default: `587`. |
| `SMTP_SECURE` | Opsional** | `false` | Set `true` jika memakai port `465` (*implicit TLS*), atau `false` untuk port `587` (STARTTLS). |
| `SMTP_USER` | Opsional** | `noreply@sukabumikota.go.id` | Alamat email / username akun pengirim SMTP. |
| `SMTP_PASS` | Opsional** | `ganti_dengan_sandi_smtp` | Kata sandi SMTP atau *App Password*. |
| `SMTP_FROM` | Opsional** | `"Portal Kota Sukabumi <noreply@sukabumikota.go.id>"` | Identitas pengirim yang tampil di kotak masuk penerima email reset sandi. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Opsional | `G-XXXXXXXXXX` | *Measurement ID* GA4 untuk memasang skrip pelacakan `gtag.js` di portal publik (perlu `pnpm build` ulang setelah diubah). |
| `GA_PROPERTY_ID` | Opsional | `123456789` | ID Properti Google Analytics 4 (angka saja). Biarkan kosong untuk mode data simulasi. |
| `GA_CLIENT_EMAIL` | Opsional | `ga-reader@project-id.iam.gserviceaccount.com` | Email *Service Account* GCP yang memiliki akses *Viewer* di GA4. |
| `GA_PRIVATE_KEY` | Opsional | `"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"` | Kunci privat *Service Account* GCP (karakter baris baru ditulis sebagai `\n` dalam satu baris tanda kutip ganda). |
| `NODE_ENV` | Otomatis | `production` | Diatur otomatis oleh `next build`/`next start` atau PM2. Mengaktifkan HSTS dan cookie sesi `Secure`. |

*\*Pilih salah satu metode koneksi database: isi `DATABASE_URL` **atau** lengkapi rangkaian `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME`.*  
*\*\*Variabel `SMTP_*` bersifat opsional saat pengembangan lokal (jika kosong pada mode development, tautan reset sandi otomatis dicetak ke terminal server). Untuk produksi, isi seluruh variabel `SMTP_*` dan `APP_URL` agar fitur **Lupa Kata Sandi** mengirim email asli.*  
*> **Tip Membuat 4 Slug Gerbang Login Acak (`LOGIN_PATH_*`)**: Jalankan `node -e "const c=require('crypto');const a='abcdefghjkmnpqrstuvwxyz23456789';const g=()=>Array.from(c.randomBytes(10),b=>a[b%a.length]).join('');console.log({SUPER_ADMIN:g(),ADMIN_BERITA:g(),ADMIN_PENGUMUMAN:g(),REPORTER:g()})"`. Apabila variabel kosong, tidak valid, atau duplikat, sistem otomatis memakai slug bawaan (`p8k3x9m2`, `v4n7r2w6`, `q9m4z7c2`, `t6b2h8y5`) dan mencatat peringatan `[auth/gateways]` di log server.*

### 3.3. Perilaku SSL Database Otomatis (`lib/db/pool.ts`)
Aplikasi menentukan penggunaan SSL PostgreSQL secara otomatis berdasarkan host tujuan:
- **Host Lokal** (`localhost`, `127.0.0.1`, `::1`): SSL **nonaktif** secara default.
- **Host Remote / Cloud** (Neon DB, managed PostgreSQL, atau server database terpisah): SSL **aktif otomatis** dengan `{ rejectUnauthorized: false }`.
- **Override Eksplisit**: Jika memakai `DATABASE_URL` ke server jaringan internal yang tidak mengaktifkan SSL, tambahkan parameter `?sslmode=disable` pada ujung *connection string*. Sebaliknya, tambahkan `?sslmode=require` untuk memaksa SSL.

---

## 4. Setup Database, Urutan Migrasi, & Seeding Awal

### 4.1. Audit Skema Database & Prasyarat Impor Awal

Berdasarkan audit langsung terhadap kueri SQL pada kode aplikasi (`app/` dan `lib/`) dibandingkan dengan berkas di folder `migrations/`, terdapat **tiga kelompok tabel** yang perlu dipahami tim IT sebelum menjalankan migrasi:

1. **Tabel yang sudah tercakup dalam berkas migrasi `.sql` (`migrations/` & `scripts/migrations.sql`)**:
   - `public.categories`, `public.berita` (termasuk tipe enum `"NewsStatus"`), `public.berita_categories`, `public.profile_pages`, `public.users`, `public.sessions`, `public.password_histories`, `public.password_reset_tokens`, `public.pengumuman`, dan `public.transparansi`.
2. **Tabel yang belum memiliki berkas `.sql` di `migrations/`, namun dibuat otomatis (*auto-create*) oleh kode aplikasi / skrip seed**:
   - `public.site_settings` — dibuat otomatis saat menjalankan `lib/site-settings/seed.ts`.
   - `public.event_banners` — dibuat otomatis oleh fungsi `ensureEventBannersTable()` di `lib/banner/actions.ts`.
3. **Tabel arsip warisan yang BELUM memiliki berkas migrasi `.sql` di `migrations/` (opsional untuk arsip lama, berasal dari dump WordPress)**:
   - **Tabel arsip warisan WordPress (`wp_posts`, `wp_postmeta`, `wp_terms`, `wp_term_taxonomy`, `wp_term_relationships`, serta opsional `wp_users`)** — Digunakan oleh `lib/db/news-public.ts`, `lib/announcements.ts`, `lib/berita/slug.ts`, dan `scripts/import-wp-transparansi.mjs` sebagai sumber arsip berita, pengumuman, & dokumen transparansi lama (*legacy fallback* / `UNION ALL`). Tabel-tabel ini **aman bila belum ada saat server baru pertama kali dinyalakan**, karena kueri publik otomatis jatuh kembali (*fallback*) ke tabel CMS (`public.berita` dan `public.pengumuman`). Apabila instansi ingin menampilkan arsip lama dari WordPress saat *go-live*, ikuti panduan konversi pada **Bagian 4.4**.

### 4.2. Membuat Database Baru (Opsional jika Belum Ada)

```bash
sudo -u postgres psql -c "CREATE DATABASE db_smi_prod;"
sudo -u postgres psql -c "CREATE USER smi_app WITH ENCRYPTED PASSWORD 'ganti_dengan_sandi_db_kuat';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE db_smi_prod TO smi_app;"
sudo -u postgres psql -d db_smi_prod -c "GRANT ALL ON SCHEMA public TO smi_app;"
```

*(Jika tersedia berkas dump arsip/skema awal `dump_awal.sql` dari Diskominfo, impor terlebih dahulu menggunakan `psql -U smi_app -d db_smi_prod -f dump_awal.sql`.)*

### 4.3. Urutan Eksekusi Migrasi & Seeding yang Benar

Jalankan perintah berikut **secara berurutan** dari direktori root proyek agar tidak terjadi kesalahan relasi *foreign key* (`berita` -> `categories`, `berita.author_id` -> `users`, `berita_categories` -> `berita` & `categories`):

```bash
# 1. Buat tabel master kategori (public.categories), tipe enum NewsStatus, dan tabel public.berita
psql "$DATABASE_URL" -f migrations/001_create_berita_table.sql

# 2. Tambah kolom visibilitas draf (was_published, author_role) pada public.berita
psql "$DATABASE_URL" -f migrations/002_add_berita_visibility_flags.sql

# 3. Buat tabel CMS 7 halaman detail Profil Kota (public.profile_pages)
psql "$DATABASE_URL" -f migrations/003_create_profile_pages_table.sql

# 4. Jalankan migrasi 004 (users, sessions, password_histories, berita.author_id),
#    007 (users.is_primary & indeks Super Admin Utama), 010 (password_reset_tokens),
#    012 (constraint role ADMIN_PENGUMUMAN), seeding 4 akun awal
#    (SUPER_ADMIN Utama, ADMIN_BERITA, ADMIN_PENGUMUMAN, REPORTER),
#    sekaligus migrasi 005 (backfill author_id arsip berita)
pnpm run seed:users

# 5. Buat tabel modul Pengumuman publik & CMS (public.pengumuman) beserta indeksnya
psql "$DATABASE_URL" -f migrations/006_create_pengumuman_table.sql

# 6. Terapkan migrasi tambahan & optimasi: indeks publik berita, public.berita_categories,
#    kolom foto profil (users.avatar_url), kolom Google Authenticator (TOTP), kolom uuid public.berita,
#    kolom author_id pada public.pengumuman, dan tabel public.transparansi (beserta is_archive & author_id)
psql "$DATABASE_URL" -f scripts/migrations.sql
psql "$DATABASE_URL" -f migrations/009_add_totp_step_up.sql
psql "$DATABASE_URL" -f migrations/011_add_berita_uuid.sql
psql "$DATABASE_URL" -f migrations/013_add_pengumuman_author_id.sql
psql "$DATABASE_URL" -f migrations/014_create_transparansi_table.sql

# 7. Buat tabel public.site_settings dan isi konfigurasi bawaan beranda/header/footer
pnpm run seed:settings

# 8. (Khusus upgrade dari database lama) Ganti section 'welcome' menjadi 'popup' di public.site_settings
psql "$DATABASE_URL" -f migrations/008_replace_welcome_with_popup_setting.sql
```

> **Catatan**:
> - Jika menggunakan variabel terpisah (`DB_HOST`, `DB_USER`, `DB_NAME`) alih-alih `DATABASE_URL`, ganti `psql "$DATABASE_URL"` dengan `psql -h localhost -U smi_app -d db_smi_prod`.
> - Skrip `pnpm run seed:users` bersifat *idempotent*: aman dijalankan ulang karena tidak menimpa akun yang sudah ada kecuali dijalankan dengan argumen `--reset`.
> - Pastikan langkah 4 (`pnpm run seed:users`) dijalankan **sebelum** `scripts/migrations.sql`, karena `scripts/migrations.sql` turut menambahkan kolom `avatar_url` dan TOTP pada tabel `public.users` & `public.sessions`.

### 4.4. Impor & Konversi Data WordPress Terbaru saat Go-Live (MySQL ke PostgreSQL)

Repositori Git **tidak menyimpan** dump database maupun folder media lokal (`public/uploads/*` dan `public/wp-content/uploads/` sudah dikecualikan di `.gitignore`). Ketika portal WordPress lama masih terus diperbarui hingga hari *cutover*, tim IT cukup mengambil snapshot WordPress terbaru saat *go-live* dengan langkah berikut:

1. **Siapkan dump MySQL WordPress terbaru** di server staging/lokal sementara (misalnya `wp_latest.sql`), lalu muat ke instance MySQL/MariaDB sementara agar bisa dibaca oleh `pgloader`.
2. **Konversi ke PostgreSQL menggunakan `pgloader`** (cukup salin tabel arsip yang dibutuhkan aplikasi: `wp_posts`, `wp_postmeta`, `wp_terms`, `wp_term_taxonomy`, `wp_term_relationships`, dan opsional `wp_users` untuk nama penulis pengumuman lama):

```lisp
-- Simpan sebagai wp_to_pg.load (ganti kredensial & nama database sesuai environment)
LOAD DATABASE
  FROM mysql://wp_user:wp_pass@127.0.0.1:3306/wp_sukabumi
  INTO postgresql://smi_app:ganti_sandi@127.0.0.1:5432/db_smi_prod

WITH include drop, create tables, create indexes, reset sequences,
     workers = 4, concurrency = 1

SET PostgreSQL PARAMETERS
  search_path TO 'public'

INCLUDING ONLY TABLE NAMES MATCHING
  'wp_posts', 'wp_postmeta', 'wp_terms', 'wp_term_taxonomy', 'wp_term_relationships', 'wp_users'

BEFORE LOAD DO
  $$ DROP TABLE IF EXISTS wp_posts, wp_postmeta, wp_terms, wp_term_taxonomy, wp_term_relationships, wp_users CASCADE; $$;
```

Jalankan konversi:
```bash
sudo apt install -y pgloader
pgloader wp_to_pg.load
```

> **Catatan Prefix Tabel WordPress**: Jika database WordPress produksi memakai prefix selain `wp_` (misalnya `smi_posts`), ubah nama tabel saat ekspor atau ganti nama tabel hasil konversi di PostgreSQL agar tepat menjadi `wp_posts`, `wp_postmeta`, `wp_terms`, `wp_term_taxonomy`, `wp_term_relationships`, dan `wp_users` pada skema `public`.

3. **Salin arsip media WordPress terbaru** ke `public/wp-content/uploads/` di server aplikasi (misalnya via `rsync -avz` dari server WordPress lama) agar gambar berita lama dan lampiran tetap tampil.
4. **(Opsional) Impor dokumen Transparansi dari arsip `public/wp-content/uploads/`**:
```bash
# Simulasi terlebih dahulu tanpa menulis ke DB
node scripts/import-wp-transparansi.mjs --dry-run

# Eksekusi impor arsip ke tabel public.transparansi (is_archive = TRUE, merujuk berkas di /wp-content/uploads/...)
node scripts/import-wp-transparansi.mjs
```

> **Urutan Aman**: Jalankan konversi tabel `wp_*` sebelum membuka akses publik, atau jalankan kapan saja tanpa mengganggu tabel CMS (`public.berita`, `public.pengumuman`, `public.users`, `public.site_settings`) karena tabel-tabel tersebut terpisah dan tidak disentuh oleh `wp_to_pg.load`.

---

## 5. Menjalankan di Lingkungan Pengembangan (Localhost)

### 5.1. Menjalankan Development Server

```bash
pnpm dev
```

Aplikasi akan aktif di `http://localhost:3000`. Panel login CMS diakses melalui masing-masing gerbang peran sesuai konfigurasi `.env.local`: `http://localhost:3000/<LOGIN_PATH_SUPER_ADMIN>`, `http://localhost:3000/<LOGIN_PATH_ADMIN_BERITA>`, `http://localhost:3000/<LOGIN_PATH_ADMIN_PENGUMUMAN>`, dan `http://localhost:3000/<LOGIN_PATH_REPORTER>` (rute `/login`, `/lupa-sandi`, serta akses `/admin` atau `/reporter` tanpa sesi mengembalikan HTTP `404`).

### 5.2. Daftar Skrip Penting (`package.json`)

| Perintah | Deskripsi |
| :--- | :--- |
| `pnpm dev` | Menjalankan server pengembangan Next.js (`next dev`) |
| `pnpm build` | Membangun bundel produksi beserta validasi TypeScript (`next build`) |
| `pnpm start` | Menjalankan server produksi Next.js (`next start`) |
| `pnpm run seed:users` | Menjalankan migrasi `004`, `007`, `010`, `012`, & `005` serta membuat akun awal RBAC |
| `pnpm run seed:settings` | Membuat tabel `public.site_settings` dan mengisi konfigurasi bawaan beranda/header/footer |
| `pnpm run reset:superadmin -- <email> <sandi_baru>` | Pemulihan darurat sandi akun `SUPER_ADMIN` melalui CLI server |
| `pnpm run reset:totp -- <email_super_admin>` | Pemulihan darurat menonaktifkan Google Authenticator (TOTP) akun `SUPER_ADMIN` dan mencabut seluruh sesinya |
| `pnpm run test:e2e` | Menjalankan seluruh rangkaian pengujian E2E Playwright secara *headless* |
| `pnpm run test:e2e:ui` | Menjalankan pengujian E2E Playwright dengan antarmuka interaktif (`--ui`) |

### 5.3. Menjalankan Pengujian E2E (Playwright)

Pengujian otomatis berada di direktori `e2e/` (`auth.setup.ts`, `auth-rbac-users.spec.ts`, `berita-autosave.spec.ts`, `password-reset.spec.ts`, `pengaturan-beranda.spec.ts`, `profil-pages.spec.ts`, `revisi-fitur-terbaru.spec.ts`, `totp-authenticator.spec.ts`, beserta helper `e2e/helpers/auth-gateways.ts`) dengan konfigurasi di `playwright.config.ts` (`workers: 1`, `baseURL: http://localhost:3000`).

```bash
# Instal browser Chromium Playwright (cukup sekali pada mesin baru)
pnpm exec playwright install chromium

# Jalankan pengujian E2E (otomatis menggunakan server localhost:3000 jika sudah berjalan)
pnpm run test:e2e
```

---

## 6. Panduan Deployment Produksi di Server VPS / Linux (Diskominfo)

### 6.1. Build Produksi & Menjalankan Proses dengan PM2

```bash
cd /var/www/sukabumi-city-website

# 1. Instal dependensi & build produksi
pnpm install --frozen-lockfile
pnpm build
```

Buat berkas konfigurasi `ecosystem.config.cjs` di direktori root proyek (atau di luar direktori Git agar tidak mengotori status repositori):

```javascript
module.exports = {
  apps: [
    {
      name: 'portal-sukabumi',
      cwd: '/var/www/sukabumi-city-website',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3000',
      instances: 1, // Gunakan 1 instance agar rate-limit in-memory tetap konsisten
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },
  ],
};
```

> **Catatan Arsitektur PM2**: Disarankan menggunakan `instances: 1` karena penyimpanan *rate limiting* autentikasi (`lib/security/rate-limit.ts`) menggunakan memori proses (`globalThis`). Menjalankan banyak worker tanpa penyimpanan bersama akan membagi kuota percobaan login per worker.

Jalankan dan simpan agar otomatis menyala saat server reboot:

```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

### 6.2. Konfigurasi Reverse Proxy Nginx (Wajib HTTPS)

Buat berkas konfigurasi `/etc/nginx/sites-available/portal-sukabumi.conf`:

```nginx
# Redirect seluruh trafik HTTP ke HTTPS
server {
    listen 80;
    listen [::]:80;
    server_name sukabumikota.go.id www.sukabumikota.go.id;

    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name sukabumikota.go.id www.sukabumikota.go.id;

    # Sertifikat SSL (sesuaikan dengan path sertifikat resmi atau Let's Encrypt)
    ssl_certificate     /etc/letsencrypt/live/sukabumikota.go.id/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/sukabumikota.go.id/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;

    # Sesuaikan dengan batas upload aplikasi (Transparansi PDF maks 25 MB + overhead form = 26 MB)
    client_max_body_size 26M;

    # Blokir akses langsung ke berkas sensitif di arsip lama (lapisan tambahan di samping proxy.ts)
    location ~* ^/wp-content/uploads/.*\.(log|php|json|dat|mmdb|htaccess|sql|txt)$ {
        return 404;
    }

    # Proxy seluruh request ke aplikasi Next.js di localhost:3000
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;

        proxy_set_header Host              $host;
        proxy_set_header X-Forwarded-Host  $host;
        proxy_set_header X-Real-IP         $remote_addr;
        # Untuk VPS langsung ke internet (tanpa CDN di depan Nginx), timpa X-Forwarded-For dengan $remote_addr agar tidak dapat dipalsukan klien.
        # Jika berada di belakang Cloudflare/CDN tepercaya, aktifkan real_ip_header di Nginx terlebih dahulu.
        proxy_set_header X-Forwarded-For   $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade           $http_upgrade;
        proxy_set_header Connection        "upgrade";

        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
    }
}
```

Aktifkan konfigurasi dan muat ulang Nginx:

```bash
sudo ln -s /etc/nginx/sites-available/portal-sukabumi.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

> **Mengapa Header `X-Real-IP` dan `X-Forwarded-For` Wajib Ditimpa Nginx?**  
> Modul `lib/security/rate-limit.ts` memprioritaskan `x-real-ip` lalu hop paling kanan dari `x-forwarded-for`. Mengatur keduanya ke `$remote_addr` di Nginx memastikan klien tidak bisa memalsukan header IP untuk melewati *rate limit*, sekaligus mencegah seluruh pengunjung terbaca sebagai `127.0.0.1`.

### 6.3. Penyimpanan Berkas Upload Lokal & Pengaturan Izin Folder

Aplikasi memvalidasi tipe MIME serta *magic bytes* berkas dan menyimpannya ke direktori lokal di bawah `public/uploads/` (`lib/upload.ts`):

| Direktori Tujuan | Modul / Fungsi | Format Diizinkan | Batas Ukuran Maksimal |
| :--- | :--- | :--- | :---: |
| `public/uploads/berita/` | Gambar utama & konten Berita | JPG, PNG, WebP | **5 MB** |
| `public/uploads/banner/` | Gambar Banner Kegiatan | JPG, PNG, WebP | **5 MB** |
| `public/uploads/pengumuman/thumbnails/` | Thumbnail Pengumuman | JPG, PNG, WebP | **5 MB** |
| `public/uploads/pengumuman/lampiran/` | Lampiran PDF Pengumuman | PDF (`%PDF-`) | **10 MB** |
| `public/uploads/transparansi/` | Dokumen PDF Transparansi | PDF (`%PDF-`) | **25 MB** |
| `public/uploads/site/` | Aset Pengaturan Situs (logo, hero, pop-up, dll.) | JPG, PNG, WebP | **5 MB** |
| `public/uploads/profile/` | Aset Gambar Halaman Profil Kota | JPG, PNG, WebP | **5 MB** |
| `public/uploads/avatars/` | Foto Profil (Avatar) Akun Pengguna | JPG, PNG, WebP | **5 MB** |

Pastikan seluruh direktori tersedia dan dapat ditulisi oleh *user* Linux yang menjalankan PM2/Node.js (contoh: `www-data` atau user deploy khusus seperti `deploy`):

```bash
# Buat seluruh subdirektori upload yang diperlukan
mkdir -p /var/www/sukabumi-city-website/public/uploads/{berita,banner,pengumuman/thumbnails,pengumuman/lampiran,transparansi,site,profile,avatars}

# Atur kepemilikan dan izin tulis untuk user yang menjalankan proses PM2
sudo chown -R deploy:deploy /var/www/sukabumi-city-website/public/uploads
sudo chmod -R 755 /var/www/sukabumi-city-website/public/uploads
```

> **Peringatan Pembaruan Kode (*Redeploy*)**: Jangan pernah menghapus direktori `public/uploads/` dan `public/wp-content/uploads/` saat melakukan *redeploy* atau pembaruan kode. Disarankan mem-backup folder `public/uploads/` secara berkala bersamaan dengan backup database.

### 6.4. Perbedaan Deployment *Preview* di Vercel vs Server VPS Produksi

| Aspek | Vercel (*Preview / Staging*) | Server VPS Linux (Produksi Diskominfo) |
| :--- | :--- | :--- |
| **Sistem Berkas (`public/uploads`)** | ***Read-Only / Ephemeral*** — unggahan berkas lokal ke disk akan gagal atau hilang saat *instance* dimuat ulang. | **Persisten (*Read-Write*)** — seluruh unggahan gambar & PDF tersimpan aman di disk VPS. |
| **Database** | Menggunakan database *cloud* (misalnya Neon PostgreSQL) via `DATABASE_URL` dengan SSL aktif otomatis. | Dapat menggunakan PostgreSQL lokal VPS atau server database internal Pemkot. |
| **Rate Limiting & Sesi** | *Serverless* membuat state in-memory *rate limit* terisolasi per *cold start*. | Proses PM2 persisten menjaga konsistensi *rate limit* in-memory. |
| **Kegunaan** | Cocok hanya untuk pratinjau antarmuka (*UI staging*), **bukan** untuk operasional CMS produksi penuh. | **Wajib** digunakan untuk lingkungan produksi resmi. |

---

## 7. Panduan Aktivasi Google Analytics 4 (GA4) Data API

Dashboard Admin menampilkan grafik pengunjung (7 hari, 30 hari, 1 tahun) dan 5 berita terpopuler melalui `lib/analytics/ga4.ts`, sementara portal publik mengirim hit kunjungan ke GA4 melalui tag `gtag.js` saat `NEXT_PUBLIC_GA_MEASUREMENT_ID` diisi. Apabila kredensial `GA_*` belum diisi (atau masih berisi nilai *placeholder* dari `.env.example`), dashboard otomatis menampilkan data simulasi disertai spanduk pemberitahuan kuning. Aktivasi analitik asli **tidak memerlukan perubahan kode** — cukup lengkapi langkah berikut:

1. **Siapkan Proyek & Aktifkan API di Google Cloud Console**:
   - Buka Google Cloud Console menggunakan akun resmi instansi.
   - Pilih atau buat proyek GCP baru.
   - Masuk ke menu **APIs & Services > Library**, cari **Google Analytics Data API**, lalu klik **Enable**.
2. **Buat Service Account & Unduh Kunci JSON**:
   - Masuk ke **IAM & Admin > Service Accounts**, klik **Create Service Account**.
   - Beri nama deskriptif (misalnya `portal-sukabumi-ga4-reader`), lalu selesaikan pembuatan tanpa perlu memberi peran GCP tingkat proyek.
   - Buka *Service Account* yang baru dibuat > tab **Keys** > **Add Key > Create new key** > pilih format **JSON** dan simpan berkasnya secara aman.
3. **Berikan Akses *Viewer* pada Properti GA4**:
   - Buka dashboard **Google Analytics 4** untuk properti portal `sukabumikota.go.id`.
   - Masuk ke **Admin (ikon roda gigi) > Property Access Management**.
   - Klik tombol **+** (*Add users*), masukkan alamat `client_email` dari berkas JSON *Service Account*, dan pilih peran **Viewer** (*Pengamat*).
   - Catat **Property ID** (hanya angka, bukan Measurement ID) melalui menu **Admin > Property Details**, dan catat **Measurement ID** (format `G-XXXXXXXXXX`) melalui menu **Admin > Data Streams > Web**.
4. **Isi 4 Variabel Lingkungan di `.env.local`**:
   - `NEXT_PUBLIC_GA_MEASUREMENT_ID`: Measurement ID (`G-XXXXXXXXXX`) agar portal publik mengirim data kunjungan ke GA4.
   - `GA_PROPERTY_ID`: angka Property ID dari langkah 3.
   - `GA_CLIENT_EMAIL`: nilai `client_email` dari berkas JSON.
   - `GA_PRIVATE_KEY`: nilai `private_key` dari berkas JSON (pertahankan `\n` di dalam tanda kutip ganda `"..."`).
5. **Build Ulang & Muat Ulang Aplikasi**:
   ```bash
   pnpm build
   pm2 restart portal-sukabumi
   ```
   *(Build ulang diperlukan agar variabel `NEXT_PUBLIC_GA_MEASUREMENT_ID` tertanam pada bundel frontend.)* Buka `/admin` untuk memverifikasi bahwa spanduk data simulasi hilang dan statistik menampilkan data aktual dari GA4.

---

## 8. Prosedur Keamanan Pasca-Instalasi & Pemulihan Darurat

### 8.1. Checklist Wajib Pasca-Instalasi (Hari Pertama)
- [ ] **Ganti seluruh kata sandi akun bawaan** hasil `pnpm run seed:users` (daftar akun awal terdapat pada konstanta `INITIAL_ACCOUNTS` di `scripts/seed-users.ts`). Kata sandi baru wajib minimal 8 karakter (maksimal 72 karakter) dengan kombinasi huruf dan angka, serta tidak boleh mengulang kata sandi yang pernah digunakan (`public.password_histories`).
- [ ] **Buat minimal 2 akun `SUPER_ADMIN` aktif** milik pejabat/administrator berbeda melalui menu **Manajemen Pengguna** di panel admin sebagai cadangan operasional (*business continuity*).
- [ ] **Verifikasi masa berlaku sandi (`PASSWORD_EXPIRY_DAYS`)** sesuai kebijakan keamanan informasi Diskominfo (bawaan: 30 hari).
- [ ] **Tetapkan `TOTP_ENCRYPTION_KEY`** (64 karakter hex acak) di `.env.local` dan aktifkan **Google Authenticator (TOTP)** pada setiap akun `SUPER_ADMIN` melalui halaman `/admin/profil`.
- [ ] **Tetapkan `LOGIN_PATH_SUPER_ADMIN`, `LOGIN_PATH_ADMIN_BERITA`, `LOGIN_PATH_ADMIN_PENGUMUMAN`, dan `LOGIN_PATH_REPORTER`** di `.env.local` dengan slug acak unik per peran dan bagikan masing-masing URL hanya kepada pejabat/operator sesuai perannya.
- [ ] **Konfigurasi `APP_URL` dan variabel `SMTP_*`** di `.env.local` apabila fitur reset kata sandi mandiri via email (`/<slug-gerbang>/lupa-sandi`) diaktifkan untuk operator.
- [ ] **Verifikasi akses HTTPS & pengalihan HTTP -> HTTPS** berjalan sempurna dan cookie `sukabumi_session` memiliki flag `HttpOnly`, `Secure`, dan `SameSite=Lax`.
- [ ] **Amankan izin berkas `.env.local`** (`chmod 600 .env.local`) dan pastikan berkas tidak dapat diakses publik.

### 8.2. Backup Berkala Database & Media Upload

Jadwalkan pencadangan otomatis harian melalui `crontab -e` pada server VPS:

```bash
# Contoh skrip backup harian pukul 02.00 WIB (simpan di /usr/local/bin/backup-portal-sukabumi.sh)
#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/var/backups/portal-sukabumi"
DATE_STAMP=$(date +"%Y%m%d_%H%M%S")
mkdir -p "$BACKUP_DIR"

# 1. Backup database PostgreSQL terkompresi
pg_dump -U smi_app -h localhost -Fc db_smi_prod > "$BACKUP_DIR/db_${DATE_STAMP}.dump"

# 2. Backup direktori upload media
tar -czf "$BACKUP_DIR/uploads_${DATE_STAMP}.tar.gz" -C /var/www/sukabumi-city-website/public uploads

# 3. Hapus arsip backup yang lebih lama dari 14 hari
find "$BACKUP_DIR" -type f -mtime +14 -delete
```

Tambahkan ke cron:
```cron
0 2 * * * /usr/local/bin/backup-portal-sukabumi.sh >> /var/log/backup-portal-sukabumi.log 2>&1
```

### 8.3. Pemulihan Darurat Akun Super Admin (`reset:superadmin`)

Apabila seluruh akun `SUPER_ADMIN` lupa kata sandi atau terkunci, administrator server yang memiliki akses SSH dapat mengatur ulang kata sandi sementara langsung melalui CLI:

```bash
cd /var/www/sukabumi-city-website
pnpm run reset:superadmin -- <email_superadmin> <sandi_sementara_baru>
```

**Perilaku keamanan skrip `scripts/reset-superadmin.ts`**:
1. Hanya mengizinkan pemulihan untuk akun dengan peran `SUPER_ADMIN` (menolak `ADMIN_BERITA` maupun `REPORTER`).
2. Memvalidasi kekuatan sandi sementara (minimal 8 karakter, kombinasi huruf dan angka, tidak pernah digunakan sebelumnya).
3. Mengaktifkan kembali status akun (`is_active = TRUE`), memaksa penggantian sandi pada login berikutnya (`must_change_password = TRUE`), mencatat hash baru ke `public.password_histories`, dan mencabut seluruh sesi aktif lama di `public.sessions`.

### 8.4. Pemulihan Darurat Google Authenticator Super Admin (`reset:totp`)

Apabila perangkat ponsel yang menyimpan aplikasi Google Authenticator milik seorang `SUPER_ADMIN` hilang, rusak, atau tidak dapat diakses lagi, administrator server dengan akses SSH dapat menonaktifkan TOTP akun tersebut secara langsung:

```bash
cd /var/www/sukabumi-city-website
pnpm run reset:totp -- <email_super_admin>
```

**Perilaku keamanan skrip `scripts/reset-totp.ts`**:
1. Hanya mengizinkan reset untuk akun dengan peran `SUPER_ADMIN`.
2. Menghapus *secret* terenkripsi (`totp_secret_encrypted = NULL`), menonaktifkan status TOTP (`totp_enabled = FALSE`), dan mereset penghitung kegagalan/penguncian (`totp_failed_attempts = 0`, `totp_locked_until = NULL`).
3. Mencabut seluruh sesi login aktif akun tersebut pada `public.sessions` sehingga pengguna harus masuk ulang dan dapat mendaftarkan ulang Google Authenticator pada perangkat barunya di `/admin/profil`.

---

## 9. Troubleshooting Umum

| Gejala / Pesan Galat | Kemungkinan Penyebab | Solusi |
| :--- | :--- | :--- |
| **Gagal koneksi PostgreSQL / error SSL (`self-signed certificate` atau `The server does not support SSL`)** | Host remote tanpa SSL atau parameter `sslmode` pada `DATABASE_URL` tidak sesuai konfigurasi server DB. | Jika DB internal tidak memakai SSL, tambahkan `?sslmode=disable` pada `DATABASE_URL`. Untuk DB lokal di VPS yang sama, gunakan `DB_HOST=localhost` agar SSL otomatis nonaktif. |
| **Login selalu gagal masuk dashboard atau `/admin` menampilkan 404 setelah submit di server produksi** | Akses masih menggunakan HTTP (bukan HTTPS) sementara `NODE_ENV=production` menetapkan flag cookie `Secure`, sehingga browser tidak menyimpan cookie `sukabumi_session`. | Aktifkan HTTPS pada Nginx dan pastikan header `X-Forwarded-Proto $scheme` diteruskan ke Next.js. |
| **Gambar / lampiran muncul `404 Not Found` di Linux VPS padahal tampil di lokal** | Sistem berkas Linux bersifat *case-sensitive* (membedakan huruf besar/kecil pada nama berkas di `public/images/` atau `public/uploads/`), atau folder upload belum disalin/dipasang. | Samakan persis kapitalisasi nama berkas dengan URL di database/kode, dan pastikan direktori `public/uploads/` serta `public/wp-content/uploads/` ada di server. |
| **Unggah gambar atau PDF gagal (`EACCES: permission denied` atau HTTP `413 Request Entity Too Large`)** | User PM2 tidak memiliki izin tulis ke `public/uploads/`, atau batas unggahan Nginx masih default (`1M`). | Jalankan `chown -R <user_pm2> public/uploads && chmod -R 755 public/uploads`, serta pastikan `client_max_body_size 26M;` sudah diterapkan pada konfigurasi Nginx lalu `systemctl reload nginx`. |
| **Login ditolak dengan pesan *"Terlalu banyak percobaan gagal..."*** | *Rate limiter* aktif setelah 5 percobaan gagal dalam jendela waktu 15 menit untuk kombinasi IP + email. | Tunggu 15 menit hingga jendela *rate limit* berakhir, atau jika mendesak (misalnya konfigurasi header proxy baru diperbaiki), lakukan `pm2 restart portal-sukabumi` dan pastikan Nginx meneruskan `X-Forwarded-For` serta `X-Real-IP`. |
| **Error `relation "public.pengumuman" does not exist`** | Migrasi tabel pengumuman belum dijalankan pada database target. | Jalankan `psql "$DATABASE_URL" -f migrations/006_create_pengumuman_table.sql` dari direktori root proyek. |
| **Gagal mengaktifkan atau memverifikasi TOTP dengan error `TOTP_ENCRYPTION_KEY wajib diisi dengan 64 karakter hex`** | Variabel `TOTP_ENCRYPTION_KEY` belum diisi atau panjangnya bukan 64 karakter heksadesimal (32 byte). | Buat kunci acak dengan `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, simpan ke `.env.local`, lalu jalankan `pm2 restart portal-sukabumi`. |
| **Email reset kata sandi (`/<slug-gerbang>/lupa-sandi`) tidak masuk ke kotak masuk pengguna** | Variabel `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, atau `APP_URL` belum dikonfigurasi, atau port SMTP diblokir firewall VPS, atau pengguna mengajukan reset melalui gerbang peran yang tidak sesuai dengan peran akunnya. | Periksa seluruh konfigurasi `SMTP_*` dan `APP_URL` di `.env.local`, pastikan pengguna membuka `/<slug-gerbang>/lupa-sandi` sesuai perannya, pastikan port `587`/`465` diizinkan keluar dari server, lalu periksa log PM2 (`pm2 logs portal-sukabumi`). Pada mode development lokal tanpa SMTP, tautan reset dicetak di terminal server. |
| **Halaman gerbang login (`/<slug>`) mengembalikan 404 padahal `LOGIN_PATH_*` sudah diisi** | Slug mengandung karakter tidak valid, panjang di luar 4–64 karakter, duplikat antar peran, atau menabrak nama rute sistem (`login`, `admin`, `reporter`, `lupa-sandi`, `berita`, dll.), sehingga aplikasi jatuh kembali ke slug bawaan. | Periksa log server untuk peringatan `[auth/gateways]`, pastikan keempat `LOGIN_PATH_*` unik dan hanya memakai huruf kecil/angka/`-`/`_`, lalu muat ulang aplikasi (`pm2 restart portal-sukabumi`). |
| **Skrip `pnpm run seed:users` / `seed:settings` / `reset:superadmin` / `reset:totp` gagal dengan error `--experimental-strip-types` atau `registerHooks`** | Versi Node.js di server masih di bawah `22.15.0` (misalnya Node 18, 20, atau 22 awal). | Mutakhirkan runtime server ke **Node.js 22 LTS (`>= 22.15.0`)** atau **Node.js 24 LTS**. |
