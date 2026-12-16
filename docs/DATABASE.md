# Dokumentasi Skema Database & Entity Relationship Diagram (ERD)

**Portal Resmi Pemerintah Kota Sukabumi**  
Dokumen Serah Terima Teknis — Dinas Komunikasi dan Informatika (Diskominfo) Kota Sukabumi

---

## 1. Ringkasan Arsitektur Database

Aplikasi Portal Resmi Pemerintah Kota Sukabumi menggunakan **PostgreSQL** (skema default `public`) melalui pustaka `pg` (`node-postgres`) dengan konfigurasi terpusat pada `lib/db/pool.ts`:

- **Connection Pooling**: Menggunakan satu *pool* global dengan batas maksimal **`max: 10`** koneksi per proses Node.js.
- **Konfigurasi Koneksi**: Mendukung `DATABASE_URL` (*connection string* utama) atau variabel terpisah (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`).
- **Deteksi SSL Otomatis**:
  - Host lokal (`localhost`, `127.0.0.1`, `::1`): SSL nonaktif secara bawaan.
  - Host *remote* / *cloud*: SSL aktif otomatis (`{ rejectUnauthorized: false }`), kecuali dioverride dengan `?sslmode=disable` pada `DATABASE_URL`.

### Pengelompokan Tabel

| Kelompok | Daftar Tabel | Sumber Definisi |
| :--- | :--- | :--- |
| **1. Tabel Inti (Migrasi SQL Resmi)** | `users`, `sessions`, `password_histories`, `password_reset_tokens`, `categories`, `berita`, `berita_categories`, `profile_pages`, `pengumuman`, `transparansi` | `migrations/001` s.d. `014` & `scripts/migrations.sql` |
| **2. Tabel *Auto-Create* (Runtime / Seed)** | `site_settings`, `event_banners` | `lib/site-settings/seed.ts`, `lib/banner/actions.ts` |
| **3. Tabel Arsip Warisan (*Legacy WordPress*)** | `wp_posts`, `wp_postmeta`, `wp_terms`, `wp_term_taxonomy`, `wp_term_relationships`, `wp_users` | Impor opsional dari dump arsip lama (*read-only fallback*) |

---

## 2. Diagram Entity Relationship (ERD)

Diagram berikut mencakup seluruh **12 tabel aktif aplikasi** pada skema `public` beserta kunci utama (`PK`), kunci asing (`FK`), kunci unik (`UK`), dan kardinalitas relasinya:

```mermaid
erDiagram
    users ||--o{ sessions : "memiliki"
    users ||--o{ password_histories : "menyimpan_riwayat"
    users ||--o{ password_reset_tokens : "meminta_reset_sandi"
    users |o--o{ berita : "menulis"
    users |o--o{ pengumuman : "menerbitkan"
    users |o--o{ transparansi : "menerbitkan"
    categories |o--o{ berita : "kategori_utama"
    berita ||--o{ berita_categories : "memiliki"
    categories ||--o{ berita_categories : "dikelompokkan_dalam"

    users {
        serial id PK
        varchar name
        varchar email UK
        text password_hash
        varchar role
        boolean is_primary
        boolean is_active
        text avatar_url
        text totp_secret_encrypted
        boolean totp_enabled
        timestamptz totp_verified_at
        bigint totp_last_step
        int totp_failed_attempts
        timestamptz totp_locked_until
        timestamptz password_changed_at
        boolean must_change_password
        timestamptz created_at
        timestamptz updated_at
    }

    sessions {
        serial id PK
        varchar token_hash UK
        int user_id FK
        timestamptz expires_at
        timestamptz totp_verified_until
        timestamptz created_at
    }

    password_histories {
        serial id PK
        int user_id FK
        text password_hash
        timestamptz created_at
    }

    password_reset_tokens {
        serial id PK
        int user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }

    categories {
        serial id PK
        varchar name UK
        varchar slug UK
        timestamptz created_at
    }

    berita {
        serial id PK
        uuid uuid UK
        varchar title
        varchar slug UK
        text content
        text image_url
        varchar caption
        varchar source_credit
        int category_id FK
        int author_id FK
        varchar author_name
        varchar author_role
        boolean was_published
        NewsStatus status
        timestamptz published_at
        timestamptz created_at
        timestamptz updated_at
    }

    berita_categories {
        int berita_id PK,FK
        int category_id PK,FK
        int position
    }

    pengumuman {
        serial id PK
        varchar title
        varchar slug UK
        varchar nomor_pengumuman
        text content
        text thumbnail_url
        text attachment_url
        varchar status
        int author_id FK
        timestamptz published_at
        timestamptz created_at
        timestamptz updated_at
    }

    profile_pages {
        varchar slug PK
        varchar title
        text description
        text hero_image
        varchar hero_image_fit
        text content_image
        varchar content_image_title
        text content_image_caption
        text content_html
        jsonb extra_data
        timestamptz updated_at
    }

    site_settings {
        varchar section_key PK
        jsonb data
        timestamp updated_at
    }

    event_banners {
        serial id PK
        varchar title
        varchar image_url
        varchar target_url
        int sort_order
        boolean is_active
        timestamp created_at
    }

    transparansi {
        serial id PK
        varchar title
        varchar slug UK
        text description
        date effective_date
        varchar pdf_url
        varchar status
        boolean is_archive
        int author_id FK
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## 3. Kamus Data (Data Dictionary) per Modul

### A. Autentikasi, Sesi, & RBAC

#### 1. `public.users`
- **Sumber definisi**: `migrations/004_create_users_and_sessions.sql`, `migrations/007_add_user_is_primary.sql`, `migrations/009_add_totp_step_up.sql`, `migrations/012_add_admin_pengumuman_role.sql`, dan `scripts/migrations.sql`
- **Fungsi**: Menyimpan akun pengelola CMS beserta peran RBAC, penanda Super Admin Utama, foto profil, konfigurasi Google Authenticator (TOTP), status aktif, dan kontrol masa berlaku kata sandi.

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik pengguna |
| `name` | `VARCHAR(150)` | `NOT NULL` | Nama lengkap / nama tampilan pengguna |
| `email` | `VARCHAR(150)` | `NOT NULL`, `UNIQUE` | Alamat email login (disimpan huruf kecil) |
| `password_hash` | `TEXT` | `NOT NULL` | Hash kata sandi bcrypt (12 *salt rounds*) |
| `role` | `VARCHAR(30)` | `NOT NULL`, `CHECK (role IN ('SUPER_ADMIN', 'ADMIN_BERITA', 'ADMIN_PENGUMUMAN', 'REPORTER'))` | Peran hak akses pengguna |
| `is_primary` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Penanda **Super Admin Utama** (dibatasi maksimal 1 baris `TRUE` oleh indeks unik parsial) |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Status aktif/nonaktif akun |
| `avatar_url` | `TEXT` | *Nullable* | Path foto profil pengguna (`/uploads/avatars/...`) |
| `totp_secret_encrypted` | `TEXT` | *Nullable* | *Secret* TOTP Google Authenticator terenkripsi AES-256-GCM (`v1:<iv>:<tag>:<cipher>`) |
| `totp_enabled` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Status aktif verifikasi *step-up* Google Authenticator |
| `totp_verified_at` | `TIMESTAMPTZ` | *Nullable* | Waktu aktivasi / verifikasi TOTP terakhir |
| `totp_last_step` | `BIGINT` | *Nullable* | *Time-step* kode TOTP terakhir yang digunakan (mencegah *replay* kode 30 detik yang sama) |
| `totp_failed_attempts` | `INTEGER` | `NOT NULL DEFAULT 0` | Jumlah percobaan gagal kode TOTP berturut-turut |
| `totp_locked_until` | `TIMESTAMPTZ` | *Nullable* | Batas waktu penguncian sementara verifikasi TOTP (15 menit setelah 5 kali gagal) |
| `password_changed_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu perubahan sandi terakhir (acuan kedaluwarsa) |
| `must_change_password` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Penanda wajib ganti sandi pada login berikutnya |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pembuatan akun |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pembaruan data akun terakhir |

#### 2. `public.sessions`
- **Sumber definisi**: `migrations/004_create_users_and_sessions.sql`, `migrations/009_add_totp_step_up.sql`, dan `scripts/migrations.sql`
- **Fungsi**: Menyimpan sesi login aktif berbasis hash SHA-256 dari cookie `sukabumi_session` beserta masa berlaku jendela verifikasi *step-up* TOTP.

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik baris sesi |
| `token_hash` | `VARCHAR(64)` | `NOT NULL`, `UNIQUE` | Hash SHA-256 token sesi (token mentah hanya di cookie) |
| `user_id` | `INTEGER` | `NOT NULL`, `REFERENCES public.users(id) ON DELETE CASCADE` | Pemilik sesi |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Waktu kedaluwarsa sesi (1 hari atau 7 hari jika *Ingat saya*) |
| `totp_verified_until` | `TIMESTAMPTZ` | *Nullable* | Batas waktu validasi *step-up* TOTP aktif pada sesi (10 menit sejak verifikasi terakhir) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu sesi dibuat |

#### 3. `public.password_histories`
- **Sumber definisi**: `migrations/004_create_users_and_sessions.sql`
- **Fungsi**: Menyimpan riwayat hash kata sandi agar pengguna tidak dapat menggunakan kembali kata sandi lama.

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik riwayat |
| `user_id` | `INTEGER` | `NOT NULL`, `REFERENCES public.users(id) ON DELETE CASCADE` | Pemilik riwayat sandi |
| `password_hash` | `TEXT` | `NOT NULL` | Hash bcrypt sandi yang pernah digunakan |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pencatatan hash |

#### 4. `public.password_reset_tokens`
- **Sumber definisi**: `migrations/010_create_password_reset_tokens.sql`
- **Fungsi**: Menyimpan token sekali pakai (berlaku 30 menit) untuk alur reset kata sandi mandiri melalui email (`/<slug-gerbang>/lupa-sandi` dan `/reset-sandi`).

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik token reset |
| `user_id` | `INTEGER` | `NOT NULL`, `REFERENCES public.users(id) ON DELETE CASCADE` | Pengguna yang meminta reset kata sandi |
| `token_hash` | `VARCHAR(64)` | `NOT NULL`, `UNIQUE` | Hash SHA-256 dari token 32-byte acak (token mentah hanya dikirim via tautan email) |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Waktu kedaluwarsa token (30 menit sejak dibuat) |
| `used_at` | `TIMESTAMPTZ` | *Nullable* | Waktu token dipakai untuk memperbarui sandi (`NULL` jika belum digunakan) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pembuatan token |

---

### B. Manajemen Berita & Kategori

#### Tipe ENUM `"NewsStatus"`
- **Sumber definisi**: `migrations/001_create_berita_table.sql`
- **Nilai valid**: `'DRAFT'`, `'SUBMITTED'`, `'PUBLISHED'`.

#### 5. `public.categories`
- **Sumber definisi**: `migrations/001_create_berita_table.sql`
- **Fungsi**: Tabel master kategori berita yang digunakan untuk pengelompokan dan filter berita.

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik kategori |
| `name` | `VARCHAR(100)` | `NOT NULL`, `UNIQUE` | Nama kategori berita |
| `slug` | `VARCHAR(120)` | `NOT NULL`, `UNIQUE` | Slug ramah URL untuk filter kategori |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `NOT NULL DEFAULT NOW()` | Waktu pembuatan kategori |

#### 6. `public.berita`
- **Sumber definisi**: `migrations/001_create_berita_table.sql`, `migrations/002_add_berita_visibility_flags.sql`, `migrations/004_create_users_and_sessions.sql`, `migrations/005_backfill_legacy_berita_author_id.sql`, `migrations/011_add_berita_uuid.sql`
- **Fungsi**: Menyimpan naskah berita mandiri hasil pengelolaan CMS (terpisah dari arsip warisan WordPress).

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik berita |
| `uuid` | `UUID` | `NOT NULL`, `UNIQUE`, `DEFAULT gen_random_uuid()` | Pengenal publik aman untuk tautan sunting `?ref=<uuid>` di CMS |
| `title` | `VARCHAR(255)` | `NOT NULL` | Judul berita |
| `slug` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Slug URL publik (`/berita/[slug]`) |
| `content` | `TEXT` | `NOT NULL` | Konten HTML berita hasil sanitasi editor TipTap |
| `image_url` | `TEXT` | *Nullable* | Path/URL gambar utama berita (`/uploads/berita/...`) |
| `caption` | `VARCHAR(255)` | *Nullable* | Keterangan / caption foto utama |
| `source_credit` | `VARCHAR(255)` | *Nullable* | Sumber foto / atribusi dokumentasi |
| `category_id` | `INT` | `REFERENCES public.categories(id) ON DELETE SET NULL` | Kategori utama (kompatibilitas relasi tunggal) |
| `author_id` | `INTEGER` | `REFERENCES public.users(id) ON DELETE SET NULL` | ID akun penulis (`NULL` diperbolehkan untuk arsip lama) |
| `author_name` | `VARCHAR(150)` | `NOT NULL DEFAULT 'Diskominfo Kota Sukabumi'` | Nama penulis yang ditampilkan pada artikel |
| `author_role` | `VARCHAR(50)` | `DEFAULT 'REPORTER'` | Peran penulis saat membuat naskah (memisahkan draf privat Reporter) |
| `was_published` | `BOOLEAN` | `DEFAULT FALSE` | Penanda bahwa berita pernah berstatus `PUBLISHED` |
| `status` | `"NewsStatus"` | `NOT NULL DEFAULT 'DRAFT'` | Status editorial: `DRAFT`, `SUBMITTED`, atau `PUBLISHED` |
| `published_at` | `TIMESTAMP WITH TIME ZONE` | *Nullable* | Waktu publikasi resmi (mendukung *back-date* WIB) |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `NOT NULL DEFAULT NOW()` | Waktu pembuatan naskah |
| `updated_at` | `TIMESTAMP WITH TIME ZONE` | `NOT NULL DEFAULT NOW()` | Waktu pembaruan terakhir |

> **Catatan Migrasi Kolom `uuid`**: Untuk instalasi basis data baru, kolom `uuid` otomatis dibuat oleh `migrations/001_create_berita_table.sql`. Untuk pemutakhiran basis data lama yang belum memiliki kolom `uuid`, jalankan `migrations/011_add_berita_uuid.sql`.

#### 7. `public.berita_categories`
- **Sumber definisi**: `scripts/migrations.sql` dan *auto-create* di `lib/berita/category.ts`
- **Fungsi**: Tabel penghubung (*junction table*) relasi banyak-ke-banyak agar satu berita dapat memiliki 1 hingga 3 kategori sekaligus.

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `berita_id` | `INT` | `PRIMARY KEY`, `NOT NULL`, `REFERENCES public.berita(id) ON DELETE CASCADE` | ID berita terkait |
| `category_id` | `INT` | `PRIMARY KEY`, `NOT NULL`, `REFERENCES public.categories(id) ON DELETE CASCADE` | ID kategori terkait |
| `position` | `INT` | `NOT NULL DEFAULT 0` | Urutan tampilan kategori pada berita |

---

### C. Informasi Publik & Pengaturan Situs

#### 8. `public.pengumuman`
- **Sumber definisi**: `migrations/006_create_pengumuman_table.sql` dan `migrations/013_add_pengumuman_author_id.sql`
- **Fungsi**: Menyimpan data pengumuman resmi pemerintah kota beserta thumbnail, berkas lampiran PDF, dan referensi akun penulis.

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik pengumuman |
| `title` | `VARCHAR(255)` | `NOT NULL` | Judul pengumuman |
| `slug` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Slug URL publik (`/pengumuman/[slug]`) |
| `nomor_pengumuman` | `VARCHAR(100)` | *Nullable* | Nomor surat/pengumuman resmi |
| `content` | `TEXT` | `NOT NULL DEFAULT ''` | Isi HTML pengumuman hasil sanitasi |
| `thumbnail_url` | `TEXT` | *Nullable* | Path gambar thumbnail (`/uploads/pengumuman/thumbnails/...`) |
| `attachment_url` | `TEXT` | *Nullable* | Path lampiran PDF (`/uploads/pengumuman/lampiran/...`) |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'DRAFT'`, `CHECK (status IN ('DRAFT', 'PUBLISHED'))` | Status tayang pengumuman |
| `author_id` | `INTEGER` | `REFERENCES public.users(id) ON DELETE SET NULL` | Referensi akun pembuat pengumuman (sinkron dengan nama, peran, & avatar) |
| `published_at` | `TIMESTAMP WITH TIME ZONE` | *Nullable* | Waktu publikasi pengumuman |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `NOT NULL DEFAULT NOW()` | Waktu pembuatan data |
| `updated_at` | `TIMESTAMP WITH TIME ZONE` | `NOT NULL DEFAULT NOW()` | Waktu pembaruan terakhir |

#### 9. `public.profile_pages`
- **Sumber definisi**: `migrations/003_create_profile_pages_table.sql`
- **Fungsi**: Menyimpan konten CMS untuk 7 halaman detail Profil Kota (`sejarah`, `visi-misi`, `lambang`, `geografi`, `sosial-ekonomi`, `dalam-angka`, `uks`).

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `slug` | `VARCHAR(100)` | `PRIMARY KEY` | Pengenal halaman profil kota |
| `title` | `VARCHAR(255)` | `NOT NULL` | Judul halaman |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` | Ringkasan / deskripsi singkat halaman |
| `hero_image` | `TEXT` | `NOT NULL DEFAULT ''` | URL/path gambar tajuk (*hero*) |
| `hero_image_fit` | `VARCHAR(20)` | `NOT NULL DEFAULT 'cover'` | Mode tampilan gambar *hero* (`cover` / `contain`) |
| `content_image` | `TEXT` | *Nullable* | URL/path gambar pendukung isi |
| `content_image_title` | `VARCHAR(255)` | *Nullable* | Judul gambar pendukung |
| `content_image_caption` | `TEXT` | *Nullable* | Keterangan gambar pendukung |
| `content_html` | `TEXT` | `NOT NULL DEFAULT ''` | Isi narasi HTML halaman |
| `extra_data` | `JSONB` | `NOT NULL DEFAULT '{}'::jsonb` | Data terstruktur tambahan khusus tiap halaman |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pembaruan terakhir |

#### 10. `public.site_settings`
- **Sumber definisi**: *Auto-create* via `lib/site-settings/seed.ts` dan pembaruan kunci bagian via `migrations/008_replace_welcome_with_popup_setting.sql`
- **Fungsi**: Menyimpan konfigurasi dinamis bagian beranda, pop-up beranda, identitas situs, tautan layanan, dan footer dalam format `JSONB`.

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `section_key` | `VARCHAR(64)` | `PRIMARY KEY` | Kunci bagian pengaturan (`hero`, `popup`, `profile`, `media`, `opd`, `partners`, `headerFooter`; kunci lama `welcome` telah digantikan oleh `popup`) |
| `data` | `JSONB` | `NOT NULL` | Objek konfigurasi JSON untuk bagian tersebut |
| `updated_at` | `TIMESTAMP WITHOUT TIME ZONE` | `DEFAULT CURRENT_TIMESTAMP` | Waktu pembaruan terakhir |

#### 11. `public.event_banners`
- **Sumber definisi**: *Auto-create* via `ensureEventBannersTable()` di `lib/banner/actions.ts`
- **Fungsi**: Menyimpan daftar banner/slider kegiatan yang tampil pada halaman beranda.

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik banner |
| `title` | `VARCHAR(255)` | `NOT NULL` | Judul/label banner |
| `image_url` | `VARCHAR(255)` | `NOT NULL` | Path gambar banner (`/uploads/banner/...`) |
| `target_url` | `VARCHAR(255)` | `DEFAULT '#'` | Tautan tujuan saat banner diklik |
| `sort_order` | `INTEGER` | `DEFAULT 0` | Urutan tampil banner (kecil ke besar) |
| `is_active` | `BOOLEAN` | `DEFAULT TRUE` | Status aktif/nonaktif penayangan |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `DEFAULT CURRENT_TIMESTAMP` | Waktu pembuatan banner |

#### 12. `public.transparansi`
- **Sumber definisi**: `migrations/014_create_transparansi_table.sql` (disertai *auto-create* fallback via `ensureTransparansiTable()` di `lib/transparansi/actions.ts`)
- **Fungsi**: Menyimpan katalog dokumen keterbukaan informasi/transparansi publik berbentuk PDF, termasuk penanda arsip migrasi WordPress (`is_archive`) dan referensi akun penerbit (`author_id`).

| Nama Kolom | Tipe Data | Constraint / Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik dokumen |
| `title` | `VARCHAR(255)` | `NOT NULL` | Judul dokumen transparansi |
| `slug` | `VARCHAR(255)` | `UNIQUE`, `NOT NULL` | Slug unik dokumen |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` | Ringkasan/keterangan dokumen (opsional pada formulir CMS) |
| `effective_date` | `DATE` | `NOT NULL` | Tanggal publikasi dokumen |
| `pdf_url` | `VARCHAR(500)` | `NOT NULL` | Path berkas PDF (`/uploads/transparansi/...` atau `/wp-content/uploads/...` untuk arsip) |
| `status` | `VARCHAR(20)` | `DEFAULT 'PUBLISHED'`, `CHECK (status IN ('DRAFT', 'PUBLISHED'))` | Status publikasi dokumen |
| `is_archive` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Penanda arsip hasil impor WordPress (`TRUE`: tampil di portal publik, terlindungi dari ubah/hapus di panel CMS) |
| `author_id` | `INTEGER` | `REFERENCES public.users(id) ON DELETE SET NULL` | Referensi akun penerbit dokumen pada `public.users` |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT CURRENT_TIMESTAMP` | Waktu unggah dokumen |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT CURRENT_TIMESTAMP` | Waktu pembaruan terakhir |

---

## 4. Ringkasan Indeks & Optimasi Kueri

Selain indeks otomatis dari `PRIMARY KEY` dan `UNIQUE` (seperti `users.email`, `berita.slug`, `pengumuman.slug`, `transparansi.slug`, dan `categories.slug`), berikut indeks eksplisit yang didefinisikan pada berkas migrasi:

| Nama Indeks | Tabel Target | Kolom Diindeks | Sumber Migrasi | Kueri / Fitur yang Dipercepat |
| :--- | :--- | :--- | :--- | :--- |
| `idx_berita_uuid` | `public.berita` | `(uuid)` *(UNIQUE)* | `001_create_berita_table.sql`, `011_add_berita_uuid.sql` | Pencarian cepat naskah berita berdasarkan parameter `?ref=<uuid>` di editor CMS |
| `idx_berita_status_published_at` | `public.berita` | `(status, published_at DESC)` | `001_create_berita_table.sql` | Daftar berita publik & beranda terurut terbaru |
| `idx_berita_public` | `public.berita` | `(status, published_at DESC)` | `scripts/migrations.sql` | Kueri rute publik (`getAllNews`, `getRelatedNews`) |
| `idx_berita_category_id` | `public.berita` | `(category_id)` | `001_create_berita_table.sql` | Filter berita berdasarkan kategori utama |
| `idx_berita_author_id` | `public.berita` | `(author_id)` | `005_backfill_legacy_berita_author_id.sql` | Filter daftar "Berita Saya" milik Reporter & hitungan artikel per user |
| `idx_sessions_token_hash` | `public.sessions` | `(token_hash)` | `004_create_users_and_sessions.sql` | Validasi cookie sesi pada setiap permintaan terautentikasi |
| `idx_sessions_user_id` | `public.sessions` | `(user_id)` | `004_create_users_and_sessions.sql` | Pencabutan seluruh sesi aktif pengguna saat ganti/reset sandi |
| `idx_password_histories_user_created` | `public.password_histories` | `(user_id, created_at DESC)` | `004_create_users_and_sessions.sql` | Pemeriksaan pencegahan penggunaan ulang kata sandi lama |
| `idx_users_single_primary_super_admin` | `public.users` | `(is_primary) WHERE is_primary = TRUE` *(UNIQUE)* | `007_add_user_is_primary.sql` | Menjamin hanya ada tepat satu akun **Super Admin Utama** di seluruh sistem |
| `idx_password_reset_tokens_token_hash` | `public.password_reset_tokens` | `(token_hash)` | `010_create_password_reset_tokens.sql` | Validasi cepat tautan reset kata sandi pada `/reset-sandi` |
| `idx_password_reset_tokens_user_id` | `public.password_reset_tokens` | `(user_id)` | `010_create_password_reset_tokens.sql` | Penghapusan/pencabutan token reset lama milik pengguna yang sama |
| `idx_password_reset_tokens_expires_at` | `public.password_reset_tokens` | `(expires_at)` | `010_create_password_reset_tokens.sql` | Pembersihan dan pengecekan token reset yang telah kedaluwarsa |
| `idx_pengumuman_status_published_at` | `public.pengumuman` | `(status, published_at DESC)` | `006_create_pengumuman_table.sql` | Daftar pengumuman publik berstatus tayang |
| `idx_pengumuman_created_at` | `public.pengumuman` | `(created_at DESC)` | `006_create_pengumuman_table.sql` | Daftar manajemen pengumuman pada panel admin |
| `idx_pengumuman_author_id` | `public.pengumuman` | `(author_id)` | `013_add_pengumuman_author_id.sql` | Join nama, peran, & avatar penulis pengumuman |
| `idx_transparansi_author_id` | `public.transparansi` | `(author_id)` | `014_create_transparansi_table.sql` | Join nama, peran, & avatar penerbit dokumen transparansi |
| `idx_transparansi_status_effective_date` | `public.transparansi` | `(status, effective_date DESC)` | `014_create_transparansi_table.sql` | Daftar publik dokumen transparansi terurut tanggal publikasi terbaru |

---

## 5. Catatan Tabel Arsip Warisan (*Legacy WordPress*)

Untuk menjaga kesinambungan arsip berita, pengumuman, dan dokumen transparansi lama dari portal WordPress sebelumnya, aplikasi mendukung pembacaan *read-only* terhadap tabel warisan berikut (apabila tersedia di database):

- `wp_posts` — Menyimpan judul (`post_title`), slug (`post_name`), isi (`post_content`), status (`post_status`), tanggal (`post_date`), dan URL media (`guid`).
- `wp_users` *(opsional)* — Digunakan sebagai sumber fallback nama penulis (`display_name`) pada halaman detail arsip pengumuman lama.
- `wp_postmeta` — Digunakan untuk menelusuri gambar unggulan (*featured image*) melalui kunci `_thumbnail_id`.
- `wp_terms`, `wp_term_taxonomy`, dan `wp_term_relationships` — Digunakan untuk memetakan kategori arsip lama (termasuk pemisahan kategori `pengumuman`).

**Perilaku Aplikasi**:
- Modul `lib/db/news-public.ts` dan `lib/announcements.ts` menggabungkan konten baru CMS dengan arsip `wp_posts` melalui `UNION ALL` (prioritas pada data CMS apabila terjadi slug sama).
- Modul `lib/berita/slug.ts` memeriksa `wp_posts.post_name` saat membentuk slug berita baru agar tidak bertabrakan dengan tautan arsip lama.
- Aplikasi **tidak pernah mengubah atau menghapus** isi tabel `wp_*`. Tabel-tabel ini bersifat **opsional** apabila instansi memutuskan memulai portal baru tanpa mengimpor arsip WordPress lama.

---

## 6. Panduan Singkat Pemeliharaan, Backup, & Restore

### Backup Database (`pg_dump`)

```bash
# Backup format custom terkompresi (direkomendasikan untuk produksi)
pg_dump -U smi_app -h localhost -Fc db_smi_prod > backup_db_smi_$(date +%Y%m%d).dump

# Alternatif backup format SQL teks biasa
pg_dump -U smi_app -h localhost db_smi_prod > backup_db_smi_$(date +%Y%m%d).sql
```

### Restore Database (`pg_restore` / `psql`)

```bash
# Restore dari berkas format custom (.dump) ke database tujuan
pg_restore -U smi_app -h localhost -d db_smi_prod --clean --if-exists backup_db_smi_YYYYMMDD.dump

# Restore dari berkas format SQL teks biasa (.sql)
psql -U smi_app -h localhost -d db_smi_prod -f backup_db_smi_YYYYMMDD.sql
```

### Rujukan Lanjutan
- Untuk urutan eksekusi lengkap migrasi SQL (`001` s.d. `011`) dan *seeding* awal, lihat **`docs/DEPLOYMENT.md` Bagian 4**.
- Untuk konfigurasi otomasi *cron job* backup harian (database + folder `public/uploads`) serta prosedur pemulihan darurat akun Super Admin (`reset:superadmin`) dan reset Google Authenticator (`reset:totp`), lihat **`docs/DEPLOYMENT.md` Bagian 8**.
