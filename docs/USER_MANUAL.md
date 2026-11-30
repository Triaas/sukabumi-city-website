# Buku Panduan Pengguna (User Manual)

**Sistem Manajemen Konten (CMS) Portal Resmi Pemerintah Kota Sukabumi**  
Dokumen Operasional Pengguna — Dinas Komunikasi dan Informatika (Diskominfo) Kota Sukabumi

---

## 1. Pendahuluan & Ringkasan Peran Pengguna

Buku panduan ini disusun sebagai pedoman operasional bagi pengelola konten dan redaksi (staf/operator OPD serta tim redaksi Diskominfo) dalam menggunakan panel pengelola Portal Resmi Pemerintah Kota Sukabumi.

Sistem menggunakan pengaturan hak akses berbasis peran (*Role-Based Access Control*) agar setiap pengguna hanya mengakses menu yang sesuai dengan tugasnya.

### Tabel Perbandingan Hak Akses (`REPORTER` vs `ADMIN_BERITA`)

| Fitur / Menu | `REPORTER` | `ADMIN_BERITA` | Keterangan |
| :--- | :---: | :---: | :--- |
| **Ruang Kerja** | Portal Reporter (`/reporter/berita`) | Portal Admin (`/admin`) | Pengguna otomatis diarahkan sesuai perannya saat masuk |
| **Dashboard Statistik & Analitik** | Tidak | Ya (Statistik Berita & Pengunjung) | Menampilkan kartu *Pengunjung Bulan Ini*, *Berita Diterbitkan*, *Peninjauan Berita*, grafik tren, dan berita terpopuler |
| **Menulis & Menyimpan Draf Berita** | Ya (Milik sendiri) | Ya | Draf pribadi Reporter tidak tampil di meja redaksi Admin sebelum diserahkan |
| **Menyerahkan Naskah ke Redaksi** | Ya | Tidak perlu (langsung terbit) | Reporter menyerahkan naskah (`Serahkan Draf`) untuk ditinjau Admin |
| **Menarik Kembali Naskah Diserahkan** | Ya (`Tarik Naskah`) | Ya (via sunting/ubah status) | Reporter dapat menarik naskah berstatus *Diserahkan* kembali ke *Draf* |
| **Menerbitkan / Menurunkan Berita** | Tidak | Ya | Hanya Admin yang berwenang menerbitkan ke portal publik atau menurunkan tayangan |
| **Menyunting & Menghapus Berita Orang Lain** | Tidak | Ya | Reporter hanya dapat menyunting/menghapus **draf miliknya sendiri** |
| **Mengelola Master Kategori Berita** | Tidak (hanya memilih) | Ya (`/admin/berita/kategori`) | Admin Berita dapat menambah, mengubah, memindahkan, dan menghapus kategori |
| **Pengumuman, Transparansi Dokumen, Banner Beranda, Pengaturan Beranda/Profil Kota, Manajemen User** | Tidak | Tidak | Menu-menu ini dikelola khusus oleh peran **`SUPER_ADMIN`** |
| **Edit Profil & Ubah Kata Sandi Mandiri** | Ya (`/reporter/profil`) | Ya (`/admin/profil`) | Berlaku untuk seluruh pengguna aktif |

> **Catatan Cakupan Dokumen**: Panduan ini mencakup operasional umum serta peran **`REPORTER`** dan **`ADMIN_BERITA`**. Panduan operasional khusus peran **`SUPER_ADMIN`** (termasuk pengelolaan *Pengumuman*, *Transparansi Dokumen*, *Banner Beranda*, *Pengaturan Beranda & Profil Kota*, serta *Manajemen User*) akan ditambahkan pada **Bab 6** setelah tahap pengujian selesai.

---

## 2. Panduan Umum (Berlaku untuk Semua Pengguna)

### 2.1. Cara Masuk (Login) ke Portal Pengelola

1. Buka peramban (*browser*) lalu akses alamat halaman masuk portal pengelola: `https://<domain-portal>/login`.
2. Masukkan **Alamat Email** kedinasan yang telah didaftarkan oleh Super Admin (contoh: `nama@sukabumikota.go.id`).
3. Masukkan **Kata Sandi** Anda. Anda dapat menekan ikon **mata** di sisi kanan kolom sandi untuk menampilkan atau menyembunyikan ketikan.
4. *(Opsional)* Centang kotak **Ingat saya selama 7 hari** jika Anda menggunakan perangkat kerja pribadi/kantor yang aman agar tidak perlu masuk ulang setiap hari. Jika tidak dicentang, sesi login berlaku selama 1 hari.
5. Klik tombol **Masuk ke Portal**.
   - Akun `REPORTER` akan diarahkan ke halaman **Berita Saya** (`/reporter/berita`).
   - Akun `ADMIN_BERITA` akan diarahkan ke halaman **Dashboard** (`/admin`).

> **Perlindungan Keamanan Login**: Apabila terjadi **5 kali percobaan gagal** (email atau kata sandi salah) dalam rentang **15 menit**, sistem akan mengunci sementara akses masuk dengan pesan *"Terlalu banyak percobaan gagal. Silakan coba lagi dalam beberapa menit."* Tunggu 15 menit sebelum mencoba kembali, atau hubungi Super Admin apabila lupa kata sandi.

### 2.2. Alur Pembaruan Kata Sandi Wajib

Pada kondisi tertentu, sistem akan otomatis mengarahkan Anda ke halaman **Perbarui Kata Sandi** (`/ganti-sandi-wajib`) sebelum mengizinkan akses ke ruang kerja. Hal ini terjadi apabila:
- Anda baru pertama kali masuk menggunakan kata sandi awal/sementara dari Super Admin; atau
- Masa berlaku kata sandi Anda telah mencapai batas kebijakan berkala (bawaan sistem: **30 hari**).

**Langkah memperbarui kata sandi wajib:**
1. Isi **Kata Sandi Saat Ini** (sandi lama atau sandi sementara dari Super Admin).
2. Isi **Kata Sandi Baru** dengan memenuhi seluruh ketentuan berikut:
   - Minimal **8 karakter** (maksimal 72 karakter).
   - Wajib mengandung **kombinasi huruf dan angka**.
   - **Tidak boleh sama** dengan kata sandi yang sedang atau pernah digunakan sebelumnya.
3. Ketik ulang sandi baru pada kolom **Konfirmasi Kata Sandi Baru**.
4. Klik tombol **Simpan Kata Sandi Baru**. Setelah berhasil, Anda akan langsung diarahkan ke ruang kerja Anda.

*(Jika Anda ingin berpindah akun pada halaman ini, klik tombol **Keluar dari Akun** di bagian bawah kartu.)*

### 2.3. Mengelola Profil & Mengubah Kata Sandi Secara Mandiri

Anda dapat memperbarui nama tampilan atau mengganti kata sandi kapan saja:
1. Klik kartu nama profil Anda di **pojok kiri bawah sidebar**.
2. Pilih menu **Edit Profil** (membuka `/reporter/profil` untuk Reporter atau `/admin/profil` untuk Admin Berita).
3. Pada halaman **Pengaturan Profil**, tersedia dua panel:
   - **Informasi Profil**: Ubah **Nama Lengkap** Anda lalu klik simpan. Alamat email dan peran akun bersifat tetap (hanya dapat diubah oleh Super Admin).
   - **Ubah Kata Sandi**: Masukkan *Kata Sandi Saat Ini*, *Kata Sandi Baru* (minimal 8 karakter, kombinasi huruf dan angka, tidak mengulang sandi lama), dan *Konfirmasi Kata Sandi Baru*, lalu simpan.

### 2.4. Cara Keluar (Logout) dengan Aman

Selalu keluar dari akun Anda setelah selesai bertugas, terutama jika menggunakan komputer bersama:
1. Klik kartu nama profil Anda di **pojok kiri bawah sidebar**.
2. Klik menu **Keluar** (berwarna merah).
3. Sesi Anda akan dihapus dan browser akan kembali ke halaman **Masuk Portal Pengelola**.

---

## 3. Panduan Operasional Peran `REPORTER`

Peran `REPORTER` bertugas menyusun naskah berita, melengkapi dokumentasi foto, menyimpan draf, dan menyerahkan naskah yang sudah siap ke meja redaksi (`ADMIN_BERITA`) untuk ditinjau dan diterbitkan.

### 3.1. Pengenalan Antarmuka Portal Reporter

Setelah masuk, Anda berada di **Portal Reporter** dengan navigasi utama di sisi kiri:
- **Ruang Kerja > Berita Saya** (`/reporter/berita`): Halaman utama daftar seluruh naskah berita milik Anda.
- **Kartu Ringkasan Statistik** di bagian atas halaman menampilkan 4 angka: **Total Naskah**, **Diterbitkan**, **Diserahkan**, dan **Draf**.
- **Bilah Pencarian & Filter**: Memudahkan pencarian berdasarkan *judul naskah*, filter *kategori*, dan filter *status*. Klik **Reset Filter** untuk mengembalikan tampilan semua naskah.

### 3.2. Langkah Demi Langkah Membuat Berita Baru

1. Dari halaman **Berita Saya**, klik tombol hijau **Tulis Berita Baru** di kanan atas.
2. **Judul Berita** *(wajib)*: Ketik judul berita yang jelas dan informatif pada kolom judul.
3. **Isi Berita (Editor Teks)**: Tulis narasi berita pada area editor. Anda dapat memanfaatkan bilah alat (*toolbar*) untuk:
   - Format huruf: **Bold (Tebal)**, *Italic (Miring)*, dan Underline (Garis Bawah).
   - Struktur tulisan: Judul bagian (*Heading 2*, *Heading 3*), daftar poin (*Bullet List*), daftar bernomor (*Numbered List*), dan kutipan (*Quote*).
   - Tautan (*Link*) serta tombol **Undo / Redo** untuk membatalkan atau mengulang perubahan.
4. **Gambar Utama Berita** *(wajib saat menyerahkan)*:
   - Seret dan lepas (*drag & drop*) berkas gambar ke area unggah, atau klik area tersebut untuk memilih berkas dari perangkat Anda.
   - Format yang didukung: **JPG, PNG, atau WebP** dengan ukuran maksimal **5 MB**.
5. **Keterangan / Caption Foto** *(wajib saat menyerahkan)*: Tulis keterangan singkat mengenai foto kegiatan.
6. **Sumber Foto / Atribusi** *(wajib saat menyerahkan)*: Cantumkan sumber dokumentasi (contoh: *Dok. Diskominfo Kota Sukabumi*).
7. **Tanggal & Waktu (WIB)** *(panel kanan)*: Otomatis terisi waktu saat ini (WIB). Anda dapat menyesuaikan ke waktu lebih awal (*back-date*) sesuai waktu liputan, namun tidak dapat memilih waktu di masa depan.
8. **Kategori Berita** *(wajib saat menyerahkan)*:
   - Klik kolom pencarian kategori dan pilih **minimal 1 kategori** hingga **maksimal 3 kategori** dari daftar yang tersedia.
   - Jika kategori yang dibutuhkan belum tersedia, hubungi Admin Berita untuk menambahkannya.
9. **Pilih Tindakan Penyimpanan**:
   - **Simpan Draf**: Menyimpan naskah sebagai draf pribadi Anda. Draf masih boleh belum lengkap dan **belum terlihat** oleh Admin Berita.
   - **Pratinjau**: Menyimpan draf sementara lalu membuka tampilan pratinjau berita di tab baru agar Anda dapat memeriksa tata letaknya.
   - **Serahkan Draf** *(tombol hijau utama)*: Mengirim naskah yang sudah lengkap ke meja redaksi Admin Berita untuk ditinjau dan diterbitkan.

> **Pengaman Perubahan Belum Tersimpan**: Jika Anda mengklik navigasi keluar saat masih ada perubahan yang belum disimpan, sistem akan menampilkan jendela konfirmasi untuk menyimpan ke draf terlebih dahulu agar tulisan tidak hilang.

### 3.3. Memahami Status Berita & Aksi pada Daftar "Berita Saya"

| Lencana Status | Warna | Arti Status | Aksi yang Tersedia untuk Reporter |
| :--- | :---: | :--- | :--- |
| **Draf** | Abu-abu | Naskah masih tersimpan secara pribadi di ruang kerja Anda dan belum dikirim ke redaksi. | **Pratinjau** (ikon mata), **Edit Draf** (ikon pena / klik judul), dan **Hapus** (ikon tong sampah). |
| **Diserahkan** | Kuning / Amber | Naskah sudah masuk ke meja redaksi dan menunggu peninjauan Admin Berita. | **Pratinjau** (ikon mata / klik judul) dan **Tarik Naskah** (ikon panah melengkung kuning untuk mengembalikan naskah ke status *Draf* agar bisa disunting lagi). |
| **Diterbitkan** | Hijau | Berita telah disetujui dan tayang secara resmi di portal publik. | Klik **Judul Berita** untuk membuka artikel yang tayang di tab baru. |

### 3.4. Batasan Hak Akses Peran `REPORTER`

Untuk menjaga kualitas dan keamanan redaksi, peran `REPORTER` **tidak dapat**:
- Menerbitkan berita secara langsung ke portal publik (harus melalui peninjauan Admin Berita).
- Menyunting atau menghapus naskah yang berstatus **Diserahkan** (harus diklik *Tarik Naskah* dulu ke *Draf*) maupun yang sudah **Diterbitkan**.
- Melihat, menyunting, atau menghapus berita milik Reporter atau Admin lain.
- Menambahkan atau menghapus master kategori berita.
- Mengakses area `/admin` (Dashboard Admin, Pengumuman, Transparansi, Banner, Pengaturan Beranda, maupun Manajemen User).

---

## 4. Panduan Operasional Peran `ADMIN_BERITA`

Peran `ADMIN_BERITA` bertugas sebagai editor redaksi yang memantau kinerja publikasi berita, meninjau naskah kiriman Reporter, menerbitkan atau menurunkan berita, serta mengelola master kategori berita.

### 4.1. Membaca Informasi pada Halaman Dashboard Admin

Setelah masuk, Anda akan melihat halaman **Dashboard** (`/admin`) dengan komponen berikut:
1. **Kartu Ringkasan Utama (3 Kartu)**:
   - **Pengunjung Bulan Ini**: Total pengunjung aktif portal selama 30 hari terakhir.
   - **Berita Diterbitkan**: Jumlah seluruh berita yang saat ini berstatus tayang (*Diterbitkan*).
   - **Peninjauan Berita**: Jumlah naskah kiriman Reporter yang sedang menunggu tinjauan Anda (*Perlu Peninjauan*).
2. **Grafik Statistik Kunjungan**:
   - Menampilkan tren pengunjung portal dalam bentuk grafik garis interaktif.
   - Gunakan tombol pemilih rentang waktu **7 Hari**, **30 Hari**, atau **1 Tahun** di kanan atas grafik untuk melihat perbandingan *Total* dan *Rata-rata Harian*.
   - Arahkan kursor ke titik-titik pada grafik untuk melihat rincian jumlah pengunjung per periode.
3. **Daftar Berita Terpopuler**:
   - Menampilkan 5 artikel berita dengan jumlah pembaca (*views*) tertinggi dalam 30 hari terakhir.

> **Catatan Data Analitik**: Angka *Pengunjung Bulan Ini*, grafik kunjungan, dan *Berita Terpopuler* bersumber dari Google Analytics 4 (GA4). Apabila tim IT belum mengaktifkan integrasi GA4 di server, dashboard secara otomatis menampilkan data contoh (*mode fallback*) agar halaman tetap berjalan normal.

### 4.2. Mengelola Berita (`/admin/berita`)

Klik menu **Berita** pada sidebar kiri untuk membuka halaman **Kelola Berita**.

#### A. Memantau & Menyaring Daftar Berita
- Bagian atas menampilkan 4 kartu statistik: **Total Naskah**, **Diterbitkan**, **Perlu Peninjauan**, dan **Draf**.
- Gunakan bilah filter untuk menyaring berita berdasarkan:
  - **Kata kunci**: Cari berdasarkan *judul berita* atau *nama penulis/reporter*.
  - **Kategori**: Saring berita pada kategori tertentu.
  - **Status**: Saring berdasarkan *Diterbitkan*, *Perlu Peninjauan*, atau *Draf*.
  - **Tanggal**: Saring berdasarkan *Bulan Ini* atau rentang tanggal khusus (*Tanggal Mulai* s.d. *Tanggal Selesai*).
  - Klik **Reset Filter** untuk menampilkan kembali seluruh daftar berita.

> **Catatan Privasi Draf**: Draf pribadi milik Reporter yang belum diserahkan **tidak ditampilkan** di tabel Kelola Berita Admin. Naskah Reporter baru muncul di meja redaksi setelah Reporter menekan *Serahkan Draf* (tampil dengan status **Perlu Peninjauan**).

#### B. Meninjau & Menerbitkan Naskah Kiriman Reporter
1. Cari berita berstatus **Perlu Peninjauan** (lencana kuning) pada tabel, atau gunakan filter status.
2. Klik **Judul Berita** atau ikon **Edit Berita** (pena) untuk membuka halaman penyuntingan naskah.
   *(Anda juga dapat mengklik ikon **Pratinjau Naskah** [mata] untuk melihat tampilan akhir sebelum menyunting.)*
3. Periksa kelengkapan judul, isi berita, gambar utama, caption, sumber foto, kategori, serta tanggal dan waktu publikasi (WIB). Lakukan perbaikan redaksional bila diperlukan.
4. Klik tombol hijau **Terbitkan Berita** untuk menayangkan berita langsung ke portal publik.

#### C. Menulis Berita Baru Langsung sebagai Admin Berita
1. Klik tombol hijau **Tambah Berita Baru** di kanan atas halaman **Kelola Berita**.
2. Lengkapi **Judul Berita**, **Isi Berita**, **Gambar Utama Berita** (JPG/PNG/WebP, maks. 5 MB), **Keterangan / Caption Foto**, **Sumber Foto**, **Tanggal & Waktu Publikasi (WIB)** (dapat diatur mundur / *back-date*, tidak boleh di masa depan), dan pilih **1–3 Kategori Berita**.
   - Sebagai Admin Berita, Anda juga dapat membuat kategori baru langsung dari panel kategori melalui tombol **Tambah Kategori Baru** (maksimal 30 karakter).
3. Pilih **Simpan Draf** (simpan internal), **Pratinjau** (lihat tampilan di tab baru), atau **Terbitkan Berita** (tayangkan langsung).

#### D. Menyunting, Menurunkan Tayangan (*Unpublish*), dan Menghapus Berita
Pada kolom **AKSI** di setiap baris tabel Kelola Berita, tersedia tombol berikut:
1. **Pratinjau Naskah** *(ikon mata)*: Aktif untuk berita berstatus *Draf* dan *Perlu Peninjauan*. Untuk berita yang sudah *Diterbitkan*, klik langsung **Judul Berita** untuk membukanya di halaman publik.
2. **Edit Berita** *(ikon pena)*: Aktif di semua status. Jika Anda menyunting berita yang sedang tayang, tombol simpannya akan bertuliskan **Simpan & Perbarui Tayangan**.
3. **Hapus Berita** *(ikon tong sampah)*: Menghapus berita secara permanen setelah konfirmasi. Gunakan dengan hati-hati karena data yang dihapus tidak dapat dikembalikan.
4. **Turunkan Tayang / Unpublish** *(ikon panah melengkung kuning)*: Muncul pada berita berstatus **Diterbitkan** untuk menarik berita dari tampilan publik tanpa menghapus isinya:
   - Jika berita ditulis oleh **Reporter**, statusnya akan turun kembali menjadi **Perlu Peninjauan**.
   - Jika berita ditulis oleh **Admin**, statusnya akan turun kembali menjadi **Draf**.

### 4.3. Mengelola Master Kategori Berita (`/admin/berita/kategori`)

Untuk membuka manajemen kategori, klik tombol **Kelola Kategori** di kanan atas halaman **Kelola Berita**:
1. **Menambah Kategori Baru**: Klik **Tambah Kategori**, masukkan nama kategori (maksimal **30 karakter**), lalu klik simpan.
2. **Mengubah Nama Kategori**: Klik ikon **Edit** (pena) pada baris kategori yang diinginkan, perbarui namanya, lalu simpan.
3. **Menghapus Kategori**:
   - Jika kategori **tidak sedang digunakan** oleh berita mana pun, klik ikon **Hapus** (tong sampah) dan konfirmasi penghapusan.
   - Jika kategori **terkunci** karena masih digunakan oleh satu atau beberapa berita, klik tombol kelola/kunci pada baris kategori tersebut untuk melihat daftar berita terkait dan **memindahkan seluruh berita tersebut ke kategori pengganti** terlebih dahulu, lalu kategori lama akan otomatis terhapus dengan aman.

### 4.4. Batasan Hak Akses Peran `ADMIN_BERITA`

Sesuai konfigurasi hak akses sistem, peran `ADMIN_BERITA` difokuskan khusus pada operasional redaksi berita dan **tidak memiliki akses** ke menu berikut (khusus `SUPER_ADMIN`):
- **Pengumuman** (`/admin/pengumuman`)
- **Transparansi Dokumen** (`/admin/transparansi`)
- **Banner Beranda** (`/admin/banner`)
- **Pengaturan Beranda & Halaman Profil Kota** (`/admin/pengaturan`)
- **Manajemen User** (`/admin/users`)

---

## 5. Panduan Praktis Unggah Berkas, Keamanan Akun, & Kendala Umum

### 5.1. Ketentuan Unggah Gambar Berita

| Jenis Berkas | Format yang Diizinkan | Batas Ukuran Maksimal | Catatan Validasi |
| :--- | :--- | :---: | :--- |
| **Gambar Utama Berita** | JPG, JPEG, PNG, WebP | **5 MB** | Sistem memeriksa isi asli berkas (*magic bytes*); berkas yang sekadar diubah ekstensinya akan ditolak. |

**Tips agar gambar tampil optimal di portal:**
- Gunakan foto berorientasi lanskap (*horizontal*, rasio 16:9 atau 4:3) agar tidak terpotong di kartu berita.
- Hindari mengunggah foto mentahan berukuran besar dari kamera (di atas 5 MB); perkecil resolusi ke kisaran lebar 1200–1600 piksel sebelum diunggah.

### 5.2. Etika Keamanan Akun bagi Operator & Redaksi

- Jangan pernah membagikan email dan kata sandi akun Anda kepada rekan kerja lain; setiap operator wajib memiliki akun masing-masing dari Super Admin agar riwayat penulis berita tercatat akurat.
- Gunakan kombinasi kata sandi yang mudah diingat namun kuat (minimal 8 karakter, mengandung huruf dan angka) dan perbarui tepat waktu saat sistem meminta pembaruan berkala (30 hari).
- Selalu klik **Keluar** setiap selesai bekerja pada komputer umum atau bersama.

### 5.3. Kendala Umum & Solusinya

| Kendala yang Dialami | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| **Gagal masuk dengan pesan *"Terlalu banyak percobaan gagal..."*** | Salah memasukkan email/sandi sebanyak 5 kali berturut-turut. | Tunggu **15 menit** lalu coba masuk kembali dengan hati-hati. Jika lupa kata sandi, hubungi Super Admin untuk melakukan reset sandi. |
| **Diarahkan paksa ke halaman *Perbarui Kata Sandi* saat baru login** | Akun memakai sandi awal/sementara atau masa berlaku sandi (30 hari) sudah habis. | Buat kata sandi baru (minimal 8 karakter, huruf + angka, berbeda dari sandi-sandi sebelumnya) pada halaman tersebut. |
| **Reporter tidak bisa menekan ikon Edit atau Hapus pada berita miliknya** | Status berita sedang **Diserahkan** atau sudah **Diterbitkan**. | Untuk berita berstatus *Diserahkan*, klik tombol **Tarik Naskah** (ikon panah melengkung kuning) agar kembali ke *Draf*. Untuk berita yang sudah *Diterbitkan*, koordinasikan dengan Admin Berita. |
| **Draf Reporter tidak muncul di tabel Kelola Berita milik Admin Berita** | Reporter baru menekan *Simpan Draf* dan belum menyerahkannya. | Minta Reporter membuka drafnya lalu menekan tombol **Serahkan Draf**. |
| **Gagal mengunggah gambar berita** | Format berkas bukan JPG/PNG/WebP (misalnya HEIC/PDF) atau ukuran melebihi 5 MB. | Konversi gambar ke format JPG/PNG/WebP dan kompres ukurannya hingga di bawah 5 MB, lalu unggah ulang. |
| **Kategori berita tidak bisa dihapus oleh Admin Berita** | Kategori masih terhubung dengan satu atau lebih naskah berita. | Klik tombol aksi pada kategori yang terkunci tersebut untuk memindahkan berita terkait ke kategori pengganti terlebih dahulu. |
| **Kategori yang diinginkan tidak ditemukan oleh Reporter** | Reporter hanya dapat memilih kategori dari daftar master yang sudah ada. | Hubungi Admin Berita untuk menambahkan kategori baru melalui menu **Kelola Kategori**. |

---

## 6. Panduan Operasional Peran `SUPER_ADMIN` *(Dalam Penyusunan)*

> **Status Bab:** *Kerangka bagian ini disiapkan sebagai penanda. Panduan lengkap operasional peran **`SUPER_ADMIN`** akan ditambahkan setelah tahap pengujian modul-modul berikut selesai dilakukan:*
> - **6.1. Dashboard Menyeluruh** (Statistik Berita, Pengumuman, Dokumen Transparansi, & Analitik GA4)
> - **6.2. Manajemen Pengumuman** (`/admin/pengumuman` — nomor pengumuman, thumbnail, lampiran PDF maks. 10 MB)
> - **6.3. Manajemen Transparansi Dokumen** (`/admin/transparansi` — dokumen PDF maks. 25 MB)
> - **6.4. Manajemen Banner Beranda** (`/admin/banner` — gambar banner maks. 5 MB, tautan, urutan, status aktif)
> - **6.5. Pengaturan Beranda & CMS Halaman Profil Kota** (`/admin/pengaturan` & `/admin/pengaturan/profil/[slug]`)
> - **6.6. Manajemen User & Reset Kata Sandi Pengguna** (`/admin/users`)
