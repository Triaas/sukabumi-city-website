# Buku Panduan Pengguna (User Manual)

**Sistem Manajemen Konten (CMS) Portal Resmi Pemerintah Kota Sukabumi**  
Dokumen Operasional Pengguna — Dinas Komunikasi dan Informatika (Diskominfo) Kota Sukabumi

---

## 1. Pendahuluan & Ringkasan Peran Pengguna

Buku panduan ini disusun sebagai pedoman operasional bagi pengelola konten dan redaksi (staf/operator OPD serta tim redaksi Diskominfo) dalam menggunakan panel pengelola Portal Resmi Pemerintah Kota Sukabumi.

Sistem menggunakan pengaturan hak akses berbasis peran (*Role-Based Access Control*) agar setiap pengguna hanya mengakses menu yang sesuai dengan tugasnya.

### Tabel Perbandingan Hak Akses (`REPORTER`, `ADMIN_BERITA`, `ADMIN_PENGUMUMAN`, & `SUPER_ADMIN`)

| Fitur / Menu | `REPORTER` | `ADMIN_BERITA` | `ADMIN_PENGUMUMAN` | `SUPER_ADMIN` | Keterangan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Ruang Kerja** | Portal Reporter (`/reporter/berita`) | Portal Admin (`/admin`) | Portal Admin (`/admin/pengumuman`) | Portal Admin (`/admin`) | Pengguna otomatis diarahkan sesuai perannya saat masuk |
| **Dashboard Statistik & Analitik** | Tidak | Ya (Statistik Berita & Pengunjung) | Tidak | Ya (Menyeluruh) | Menampilkan kartu statistik, grafik tren kunjungan, dan berita terpopuler |
| **Menulis & Menyimpan Draf Berita** | Ya (Milik sendiri) | Ya | Tidak | Ya | Draf pribadi Reporter tidak tampil di meja redaksi Admin sebelum diserahkan |
| **Menyerahkan Naskah ke Redaksi** | Ya | Tidak perlu (langsung terbit) | Tidak | Tidak perlu (langsung terbit) | Reporter menyerahkan naskah (`Serahkan Draf`) untuk ditinjau Admin |
| **Menarik Kembali Naskah Diserahkan** | Ya (`Tarik Naskah`) | Ya (via sunting/ubah status) | Tidak | Ya (via sunting/ubah status) | Reporter dapat menarik naskah berstatus *Diserahkan* kembali ke *Draf* |
| **Menerbitkan / Menurunkan Berita** | Tidak | Ya | Tidak | Ya | Hanya Admin Berita dan Super Admin yang berwenang menerbitkan atau menurunkan berita |
| **Menyunting & Menghapus Berita Orang Lain** | Tidak | Ya | Tidak | Ya | Reporter hanya dapat menyunting/menghapus **draf miliknya sendiri** |
| **Mengelola Master Kategori Berita** | Tidak (hanya memilih) | Ya (`/admin/berita/kategori`) | Tidak | Ya (`/admin/berita/kategori`) | Menambah, mengubah nama, memindahkan berita, dan menghapus kategori |
| **Pengumuman (`/admin/pengumuman`) & Transparansi Dokumen (`/admin/transparansi`)** | Tidak | Tidak | Ya | Ya | Pengelolaan pengumuman resmi & katalog dokumen transparansi PDF daerah |
| **Banner Beranda (`/admin/banner`) & Pengaturan Beranda/Profil Kota (`/admin/pengaturan`)** | Tidak | Tidak | Tidak | Ya | Pengelolaan tampilan beranda & CMS 7 halaman Profil Kota khusus peran `SUPER_ADMIN` |
| **Manajemen User (`/admin/users`)** | Tidak | Tidak | Tidak | Ya (Berjenjang) | **Super Admin Utama** mengelola semua akun termasuk `SUPER_ADMIN`; **Super Admin 2** mengelola `ADMIN_BERITA`, `ADMIN_PENGUMUMAN`, dan `REPORTER` (rincian di Bab 6.6) |
| **Edit Profil, Foto Profil, & Ubah Kata Sandi Mandiri** | Ya (`/reporter/profil` — foto profil & sandi) | Ya (`/admin/profil` — foto profil & sandi) | Ya (`/admin/profil` — foto profil & sandi) | Ya (`/admin/profil` — nama, foto profil, sandi, & TOTP) | Nama lengkap `REPORTER`, `ADMIN_BERITA`, dan `ADMIN_PENGUMUMAN` dikunci (hanya diubah oleh `SUPER_ADMIN`); `SUPER_ADMIN` memiliki pengaturan Google Authenticator (TOTP) |

> **Catatan Cakupan Dokumen**: Panduan ini mencakup operasional umum (termasuk reset sandi mandiri via email dan konfirmasi keluar), panduan lengkap seluruh peran **`REPORTER`**, **`ADMIN_BERITA`**, **`ADMIN_PENGUMUMAN`**, dan **`SUPER_ADMIN`** (Dashboard Menyeluruh, Pengumuman, Transparansi Dokumen, Banner Beranda, seluruh tab Pengaturan Beranda & CMS Profil Kota, serta Manajemen User & TOTP), ditambah fitur aksesibilitas **Pembaca Suara (*Text-to-Speech*)** portal publik pada **Bab 7**.

---

## 2. Panduan Umum (Berlaku untuk Semua Pengguna)

### 2.1. Cara Masuk (Login) ke Portal Pengelola

1. Buka peramban (*browser*) lalu akses **alamat gerbang masuk khusus sesuai peran akun Anda** yang diberikan oleh Super Admin/Diskominfo (`https://<domain-portal>/<gerbang-peran>`). Demi keamanan, setiap peran (`Super Admin`, `Admin Berita`, `Admin Pengumuman`, dan `Reporter`) memiliki tautan gerbang masuk yang berbeda, sedangkan alamat umum seperti `/login`, `/admin`, atau `/reporter` sebelum login akan menampilkan halaman 404.
2. Masukkan **Alamat Email** kedinasan yang telah didaftarkan oleh Super Admin (contoh: `nama@sukabumikota.go.id`). Pastikan Anda menggunakan gerbang yang sesuai dengan peran akun Anda.
3. Masukkan **Kata Sandi** Anda. Anda dapat menekan ikon **mata** di sisi kanan kolom sandi untuk menampilkan atau menyembunyikan ketikan.
4. *(Opsional)* Centang kotak **Ingatkan saya** jika Anda menggunakan perangkat kerja pribadi/kantor yang aman agar sesi login berlaku selama **7 hari** dan tidak perlu masuk ulang setiap hari. Jika tidak dicentang, sesi login berlaku selama **1 hari**.
5. Klik tombol **Masuk ke Portal**.
   - Akun `REPORTER` akan diarahkan ke halaman **Berita Saya** (`/reporter/berita`).
   - Akun `ADMIN_PENGUMUMAN` akan diarahkan ke halaman **Pengumuman** (`/admin/pengumuman`).
   - Akun `ADMIN_BERITA` dan `SUPER_ADMIN` akan diarahkan ke halaman **Dashboard** (`/admin`).

> **Perlindungan Keamanan Login**: Apabila terjadi **5 kali percobaan gagal** (email atau kata sandi salah) dalam rentang **15 menit**, sistem akan mengunci sementara akses masuk dan menampilkan kotak peringatan merah disertai **hitung mundur waktu tunggu secara *real-time* (`MM:SS`)**, misalnya *"Terlalu banyak percobaan gagal. Silakan coba lagi dalam 14:59."* Tunggu hingga hitung mundur selesai sebelum mencoba kembali, atau gunakan tautan **Lupa kata sandi?** (lihat Subbab 2.5) / hubungi Super Admin apabila lupa kata sandi. Apabila Anda mengubah isi kolom **Alamat Email** (misalnya untuk masuk menggunakan akun lain), pesan peringatan dan timer hitung mundur akan otomatis hilang.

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

### 2.3. Mengelola Profil, Foto Profil (Avatar), & Kata Sandi Secara Mandiri

Anda dapat memperbarui foto profil atau mengganti kata sandi kapan saja:
1. Klik kartu nama profil Anda di **pojok kiri bawah sidebar**.
2. Pilih menu **Edit Profil** (membuka `/reporter/profil` untuk Reporter atau `/admin/profil` untuk Admin Berita, Admin Pengumuman, & Super Admin).
3. Pada halaman **Pengaturan Profil**, tersedia panel berikut:
   - **Informasi Profil & Foto Profil (Avatar)**:
     - **Foto Profil**: Unggah atau ganti foto profil Anda (format **JPG, PNG, atau WebP**, ukuran maksimal **5 MB**), atau hapus foto untuk kembali menampilkan inisial nama. Foto profil otomatis tersinkronisasi pada sidebar serta atribusi penulis berita, pengumuman, dan penerbit dokumen transparansi.
     - **Nama Lengkap**: Khusus peran **`SUPER_ADMIN`** dapat mengubah nama lengkapnya secara mandiri. Untuk peran **`REPORTER`**, **`ADMIN_BERITA`**, dan **`ADMIN_PENGUMUMAN`**, kolom Nama Lengkap **dikunci** (*read-only*) demi konsistensi identitas penulis/penerbit; hubungi Super Admin apabila perlu perbaikan nama.
     - **Alamat Email & Peran**: Bersifat tetap dan hanya dapat diubah oleh Super Admin.
   - **Ubah Kata Sandi**: Masukkan *Kata Sandi Saat Ini*, *Kata Sandi Baru* (minimal 8 karakter, kombinasi huruf dan angka, tidak mengulang sandi lama), dan *Konfirmasi Kata Sandi Baru*, lalu simpan.
   - **Keamanan 2 Langkah — Google Authenticator (Khusus `SUPER_ADMIN`)**: Tersedia kartu pengaturan TOTP pada `/admin/profil` untuk mengamankan aksi sensitif di Manajemen User (rincian pada Bab 6.6).

### 2.4. Cara Keluar (Logout) dengan Aman

Selalu keluar dari akun Anda setelah selesai bertugas, terutama jika menggunakan komputer bersama:
1. Klik kartu nama profil Anda di **pojok kiri bawah sidebar**.
2. Klik menu **Keluar** (berwarna merah).
3. Jendela **Konfirmasi Keluar** (*"Apakah Anda yakin ingin keluar dari akun ini?"*) akan muncul untuk mencegah keluar tanpa sengaja. Klik **Keluar** untuk mengonfirmasi (atau **Batal** / tombol `Esc` untuk tetap masuk).
4. Setelah dikonfirmasi, sesi Anda akan dihapus dan browser akan kembali ke halaman gerbang masuk sesuai peran akun Anda.

### 2.5. Lupa Kata Sandi & Reset Mandiri melalui Email

Apabila Anda lupa kata sandi login, Anda dapat mengatur ulang kata sandi secara mandiri tanpa harus menunggu Super Admin (selama konfigurasi email SMTP aktif di server):
1. Pada halaman gerbang masuk sesuai peran akun Anda (`https://<domain-portal>/<gerbang-peran>`), klik tautan **Lupa kata sandi?** untuk membuka halaman permintaan reset peran tersebut (`/<gerbang-peran>/lupa-sandi`).
2. Masukkan **Alamat Email** akun kedinasan Anda lalu klik tombol kirim tautan reset.
   - Demi keamanan privasi akun, sistem menampilkan pesan konfirmasi netral meskipun email tidak terdaftar atau berbeda peran dengan gerbang yang dibuka.
   - Permintaan reset dibatasi *rate limit* (**5 percobaan / 15 menit**) untuk mencegah penyalahgunaan.
3. Buka kotak masuk email Anda dan klik tautan reset kata sandi (`/reset-sandi?token=...`). Tautan bersifat **sekali pakai** dan berlaku selama **30 menit**.
4. Pada halaman **Reset Kata Sandi**, masukkan **Kata Sandi Baru** (minimal 8 karakter, kombinasi huruf dan angka, tidak mengulang kata sandi lama) dan **Konfirmasi Kata Sandi Baru**, lalu simpan.
5. Setelah berhasil, seluruh sesi login lama Anda otomatis dicabut dan browser otomatis diarahkan kembali ke gerbang masuk peran Anda agar dapat masuk menggunakan kata sandi baru.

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

> **Simpan Otomatis Dua Lapis (*Auto-Save* Draf) & Pengaman Perubahan**:
> - **Lapis 1 — Cadangan Lokal Browser**: Setiap perubahan ketikan otomatis dicadangkan di perangkat Anda dalam ~0,5 detik (bertahan hingga **7 hari**). Jika koneksi internet terputus (*Offline, tersimpan di perangkat*) atau tab tertutup tanpa sengaja, saat halaman dibuka kembali akan muncul banner pemulihan draf lokal.
> - **Lapis 2 — Simpan Otomatis ke Server**: Untuk naskah baru atau yang berstatus **Draf**, sistem otomatis menyimpannya sebagai draf di server setelah ~3 detik berhenti mengetik (ditandai indikator *Tersimpan otomatis HH:MM WIB*).
> - **Pengaman Navigasi**: Jika Anda mengklik navigasi keluar saat masih ada perubahan yang belum disimpan ke server, sistem menampilkan jendela konfirmasi untuk menyimpan ke draf terlebih dahulu agar tulisan tidak hilang.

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

> **Perilaku *Auto-Save* pada Editor Admin**: Sama seperti editor Reporter, naskah baru dan berstatus **Draf** akan tersimpan otomatis ke perangkat (lapis 1) dan ke server (lapis 2, *Tersimpan otomatis HH:MM WIB*). Namun, saat Anda menyunting berita yang berstatus **Perlu Peninjauan** atau sudah **Diterbitkan**, sistem hanya mengaktifkan **Cadangan lokal aktif** di perangkat agar tayangan publik/redaksi tidak berubah sebelum Anda menekan tombol **Simpan** atau **Simpan & Perbarui Tayangan**.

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
   - Jika kategori **masih digunakan** oleh satu atau beberapa berita, klik tombol kelola berita terkait pada baris kategori tersebut untuk membuka jendela pop-up **Kategori Masih Digunakan** dengan fitur berikut:
     - **Pencarian & Pilih Massal (*Multi-Select*)**: Gunakan kolom pencarian untuk menyaring judul berita terkait, lalu centang berita tertentu satu per satu atau centang **Pilih semua** untuk menandai seluruh berita dalam daftar.
     - **Mode Default (0 berita dicentang)**:
       - **Pindahkan Semua Berita & Hapus Kategori**: Memilih kategori tujuan lalu memindahkan seluruh berita terkait ke kategori tersebut sekaligus menghapus kategori asal.
       - **Hapus Kategori & Jadikan Draf**: Menghapus kategori asal secara langsung melalui **konfirmasi 2-langkah** (*klik tombol lalu konfirmasi **Ya, Hapus & Jadikan Draf***) tanpa memindahkan berita ke kategori lain.
       - **Batal**: Menutup jendela tanpa melakukan perubahan.
     - **Mode Berita Terpilih (minimal 1 berita dicentang)**:
       - **Pindahkan X Berita**: Memindahkan berita yang dicentang ke kategori tujuan **tanpa menghapus** kategori asal.
       - **Pindahkan & Hapus Kategori**: Memindahkan berita yang dicentang ke kategori tujuan sekaligus menghapus kategori asal. Apabila hanya sebagian berita yang dicentang, sistem akan menampilkan konfirmasi *inline* terlebih dahulu karena sisa berita yang tidak dicentang akan mengikuti aturan *auto-draf*.
       - **Batal**: Menutup jendela tanpa melakukan perubahan.

> **Dampak *Auto-Draf* & Label `Tanpa Kategori`**: Saat kategori dihapus tanpa memindahkan suatu berita, berita yang **hanya memiliki kategori tersebut** akan otomatis diturunkan menjadi status **Draf** dengan label **Tanpa Kategori** (tampil di daftar berita Admin maupun Reporter, dan tidak ikut terjaring pada filter kategori `Informasi`). Berita tersebut **wajib dipilihkan minimal 1 kategori baru** sebelum dapat diterbitkan kembali. Sementara itu, berita yang masih memiliki kategori lain akan tetap tayang normal dengan sisa kategori yang dimilikinya.

### 4.4. Batasan Hak Akses Peran `ADMIN_BERITA`

Sesuai konfigurasi hak akses sistem, peran `ADMIN_BERITA` difokuskan khusus pada operasional redaksi berita dan **tidak memiliki akses** ke menu berikut:
- **Pengumuman** (`/admin/pengumuman`) *(khusus `SUPER_ADMIN` & `ADMIN_PENGUMUMAN`)*
- **Transparansi Dokumen** (`/admin/transparansi`) *(khusus `SUPER_ADMIN` & `ADMIN_PENGUMUMAN`)*
- **Banner Beranda** (`/admin/banner`) *(khusus `SUPER_ADMIN`)*
- **Pengaturan Beranda & Halaman Profil Kota** (`/admin/pengaturan`) *(khusus `SUPER_ADMIN`)*
- **Manajemen User** (`/admin/users`) *(khusus `SUPER_ADMIN`)*

### 4.5. Panduan Operasional Peran `ADMIN_PENGUMUMAN`

Peran `ADMIN_PENGUMUMAN` difokuskan khusus untuk mempublikasikan pengumuman resmi instansi dan katalog dokumen keterbukaan informasi daerah:
- **Menu yang Dapat Diakses**:
  1. **Pengumuman** (`/admin/pengumuman`) — membuat, menyunting, pratinjau (termasuk draf), menerbitkan, menurunkan tayang, dan menghapus pengumuman resmi (panduan rinci pada **Bab 6.2**).
  2. **Transparansi Dokumen** (`/admin/transparansi`) — mengunggah, menyunting, pratinjau PDF, menerbitkan, menurunkan tayang, dan menghapus dokumen transparansi CMS (panduan rinci pada **Bab 6.3**).
  3. **Edit Profil** (`/admin/profil`) — memperbarui foto profil dan mengganti kata sandi mandiri (nama lengkap dikunci dan dikelola oleh Super Admin).
- **Batasan Akses**: Peran `ADMIN_PENGUMUMAN` **tidak memiliki akses** ke Dashboard (`/admin`), Berita & Kategori (`/admin/berita`), Banner Beranda (`/admin/banner`), Pengaturan Beranda/Profil Kota (`/admin/pengaturan`), Manajemen User (`/admin/users`), maupun Portal Reporter (`/reporter/*`). Setiap percobaan akses ke rute tersebut otomatis dialihkan kembali ke `/admin/pengumuman`.

---

## 5. Panduan Praktis Unggah Berkas, Keamanan Akun, & Kendala Umum

### 5.1. Ketentuan Unggah Gambar Berita

| Jenis Berkas | Format yang Diizinkan | Batas Ukuran Maksimal | Catatan Validasi |
| :--- | :--- | :---: | :--- |
| **Gambar Utama Berita** | JPG, JPEG, PNG, WebP | **5 MB** | Sistem memeriksa isi asli berkas (*magic bytes*); berkas yang sekadar diubah ekstensinya akan ditolak. |
| **Foto Profil (Avatar)** | JPG, JPEG, PNG, WebP | **5 MB** | Validasi format & *magic bytes* serupa; disimpan di `/uploads/avatars/` dan tampil di sidebar serta atribusi berita. |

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
| **Membuka `/login`, `/admin`, atau `/reporter` sebelum masuk menampilkan halaman 404** | Demi keamanan, alamat masuk umum dinonaktifkan dan setiap peran memiliki tautan gerbang masuk acak masing-masing. | Gunakan alamat gerbang masuk khusus sesuai peran akun Anda (`https://<domain-portal>/<gerbang-peran>`) yang diberikan oleh Super Admin/Diskominfo. |
| **Gagal masuk dengan pesan *"Terlalu banyak percobaan gagal. Silakan coba lagi dalam MM:SS."*** | Salah memasukkan email/sandi sebanyak 5 kali dalam 15 menit. | Pantau hitung mundur *real-time* hingga `00:00` lalu coba masuk kembali dengan hati-hati. Jika ingin masuk memakai akun lain, ubah isi kolom **Alamat Email** agar peringatan dan timer hilang otomatis. Jika lupa kata sandi, gunakan tautan **Lupa kata sandi?** atau hubungi Super Admin. |
| **Tautan reset kata sandi dari email tidak bisa dipakai / kedaluwarsa** | Tautan reset hanya berlaku **30 menit** dan bersifat **sekali pakai**. | Buka kembali gerbang masuk sesuai peran akun Anda lalu klik **Lupa kata sandi?** untuk meminta tautan reset baru melalui email. |
| **Kolom Nama Lengkap di halaman Edit Profil tidak bisa diubah** | Akun berstatus `REPORTER`, `ADMIN_BERITA`, atau `ADMIN_PENGUMUMAN` (nama lengkap dikunci untuk konsistensi atribusi penulis/penerbit). | Hubungi **Super Admin** untuk memperbarui nama lengkap Anda melalui menu **Manajemen User**. |
| **Perangkat Google Authenticator (`SUPER_ADMIN`) hilang atau tidak bisa diakses** | Verifikasi *step-up* TOTP aktif pada akun Super Admin sehingga aksi sensitif Manajemen User meminta kode 6 digit. | Hubungi tim IT / administrator server untuk menonaktifkan TOTP sementara melalui perintah CLI `pnpm run reset:totp -- <email_super_admin>`, lalu daftarkan ulang Google Authenticator di `/admin/profil`. |
| **Diarahkan paksa ke halaman *Perbarui Kata Sandi* saat baru login** | Akun memakai sandi awal/sementara atau masa berlaku sandi (30 hari) sudah habis. | Buat kata sandi baru (minimal 8 karakter, huruf + angka, berbeda dari sandi-sandi sebelumnya) pada halaman tersebut. |
| **Reporter tidak bisa menekan ikon Edit atau Hapus pada berita miliknya** | Status berita sedang **Diserahkan** atau sudah **Diterbitkan**. | Untuk berita berstatus *Diserahkan*, klik tombol **Tarik Naskah** (ikon panah melengkung kuning) agar kembali ke *Draf*. Untuk berita yang sudah *Diterbitkan*, koordinasikan dengan Admin Berita. |
| **Draf Reporter tidak muncul di tabel Kelola Berita milik Admin Berita** | Reporter baru menekan *Simpan Draf* dan belum menyerahkannya. | Minta Reporter membuka drafnya lalu menekan tombol **Serahkan Draf**. |
| **Gagal mengunggah gambar berita** | Format berkas bukan JPG/PNG/WebP (misalnya HEIC/PDF) atau ukuran melebihi 5 MB. | Konversi gambar ke format JPG/PNG/WebP dan kompres ukurannya hingga di bawah 5 MB, lalu unggah ulang. |
| **Kategori berita tidak bisa langsung dihapus karena masih digunakan** | Kategori masih terhubung dengan satu atau lebih naskah berita. | Klik tombol kelola berita terkait pada baris kategori tersebut. Anda dapat memindahkan sebagian/seluruh berita via *multi-select* ke kategori pengganti, atau memilih **Hapus Kategori & Jadikan Draf** (berita yang tidak memiliki kategori lain akan otomatis menjadi **Draf** berlabel **Tanpa Kategori** dan perlu diberi minimal 1 kategori sebelum diterbitkan lagi). |
| **Kategori yang diinginkan tidak ditemukan oleh Reporter** | Reporter hanya dapat memilih kategori dari daftar master yang sudah ada. | Hubungi Admin Berita untuk menambahkan kategori baru melalui menu **Kelola Kategori**. |

---

## 6. Panduan Operasional Peran `SUPER_ADMIN`

Peran `SUPER_ADMIN` memiliki akses penuh ke seluruh modul CMS portal, meliputi Dashboard menyeluruh, Berita & Kategori (Bab 4), Pengumuman, Transparansi Dokumen, Banner Beranda, Pengaturan Beranda & Profil Kota, serta Manajemen User.

### 6.1. Dashboard Menyeluruh (`/admin`)

Berbeda dari `ADMIN_BERITA` yang menampilkan 3 kartu ringkasan berita, halaman **Dashboard** bagi `SUPER_ADMIN` menampilkan **6 kartu statistik menyeluruh**:
1. **Pengunjung Bulan Ini** (30 hari terakhir dari GA4).
2. **Berita Diterbitkan** dan **Peninjauan Berita** (naskah kiriman Reporter yang menunggu tinjauan).
3. **Pengumuman Diterbitkan** dan **Draf Pengumuman**.
4. **Dokumen Diterbitkan** (katalog Transparansi Dokumen).

Di bawah kartu ringkasan tersedia **Grafik Statistik Kunjungan** (filter **7 Hari**, **30 Hari**, dan **1 Tahun**) serta **5 Berita Terpopuler Bulan Ini**. Apabila kredensial Google Analytics 4 belum dihubungkan di server, dashboard menampilkan spanduk pemberitahuan kuning yang menandakan bahwa angka kunjungan dan berita terpopuler masih berupa data simulasi.

### 6.2. Manajemen Pengumuman (`/admin/pengumuman` — `SUPER_ADMIN` & `ADMIN_PENGUMUMAN`)

Menu **Pengumuman** digunakan untuk mempublikasikan surat edaran, jadwal layanan, maupun pengumuman resmi Pemkot Sukabumi:
1. **Menambah Pengumuman**: Klik tombol **Tambah Pengumuman**, lalu isi **Judul Pengumuman**, **Nomor Pengumuman** *(opsional)*, **Isi Pengumuman** (editor teks), **Tanggal & Waktu Publikasi (WIB)**, **Thumbnail** *(opsional, JPG/PNG/WebP maks. 5 MB)*, dan **Lampiran PDF** *(wajib saat menerbitkan, format PDF maks. 10 MB)*. Nama, peran, dan foto profil penulis otomatis tercatat dari akun yang sedang login dan tampil di tabel admin maupun halaman detail publik (`/pengumuman/[slug]`).
2. **Menyimpan & Menerbitkan**: Pilih status **Draf** untuk menyimpan sementara tanpa menayangkan ke publik, atau **Diterbitkan** untuk langsung menayangkan di halaman `/pengumuman`.
3. **Pratinjau, Sunting, Turunkan Tayang, & Hapus**: Gunakan pencarian dan filter status pada tabel untuk mencari pengumuman. Setiap baris menyediakan aksi **Pratinjau** (termasuk pratinjau draf bagi `SUPER_ADMIN` & `ADMIN_PENGUMUMAN`), **Edit**, **Turunkan Tayang** (mengembalikan pengumuman tayang ke status *Draf*), dan **Hapus** (menghapus data beserta berkas thumbnail/PDF-nya).

### 6.3. Manajemen Transparansi Dokumen (`/admin/transparansi` — `SUPER_ADMIN` & `ADMIN_PENGUMUMAN`)

Menu **Transparansi Dokumen** mengelola katalog dokumen keterbukaan informasi daerah yang tampil (lengkap dengan kotak pencarian dan paginasi) di seksi Transparansi beranda:
1. **Menambah Dokumen**: Klik **Tambah Dokumen**, lalu lengkapi **Judul Dokumen**, **Tanggal Publikasi** (tidak boleh melebihi tanggal hari ini WIB), **Deskripsi Program** *(opsional)*, dan unggah **Berkas Dokumen PDF** (format `.pdf`, ukuran maksimal **25 MB**). Kolom **Penerbit** terisi otomatis dari akun admin yang sedang aktif dan dipertahankan saat dokumen disunting.
2. **Status Publikasi**: Pilih **Diterbitkan** agar dokumen langsung tampil di portal publik dan dapat dibuka melalui penampil PDF bawaan, atau **Draf** untuk menyimpannya secara internal terlebih dahulu.
3. **Pengelolaan Tabel & Arsip**: Gunakan pencarian (judul, deskripsi, atau penerbit), filter status, serta tombol **Pratinjau PDF**, **Edit**, **Turunkan Tayang**, dan **Hapus** pada kolom aksi. Dokumen arsip lama hasil migrasi WordPress (`is_archive = TRUE`) tampil di portal publik namun sengaja disembunyikan dari tabel CMS agar tidak terhapus secara tidak sengaja.

### 6.4. Manajemen Banner Beranda (`/admin/banner`)

Menu **Banner** mengelola slider/carousel gambar acara dan informasi prioritas di halaman beranda:
1. **Menambah Banner**: Klik **Tambah Banner**, isi **Judul / Deskripsi Banner**, unggah **Gambar Banner** (format JPG/PNG/WebP, maks. **5 MB**), isi **Tautan Tujuan** *(opsional, mendukung URL `https://...` atau path internal `/...`)*, atur **Urutan Tampil** (angka kecil tampil lebih dulu), dan tentukan status **Aktif** atau **Nonaktif**.
2. **Mengatur Urutan & Status**: Urutan tampil otomatis dinormalisasi saat banner ditambah, diubah urutannya, atau dihapus. Gunakan sakelar status untuk mengaktifkan/menonaktifkan penayangan banner di beranda tanpa menghapus datanya.

### 6.5. Pengaturan Beranda & Profil Kota (`/admin/pengaturan`)

Menu **Pengaturan** menyediakan 7 tab konfigurasi halaman beranda pengunjung disertai pengaman perubahan belum tersimpan (*unsaved changes*) saat berpindah tab atau halaman:
- **Hero Section**: Mengatur teks sambutan utama (label atas, judul kota, subjudul/slogan), daftar foto slider latar belakang (unggah JPG/PNG/WebP maks. 5 MB), serta interval pergantian slide.
- **Pop-up Beranda**: Menggantikan seksi Sambutan lama untuk menampilkan pop-up informasi visual saat pengunjung membuka beranda:
  1. Atur sakelar aktif/nonaktif penayangan pop-up.
  2. Unggah **Gambar Pop-up** (JPG/PNG/WebP maks. **5 MB**) dan isi **Tautan Tujuan** *(opsional, path internal `/...` atau URL `https://...`)*.
  3. Klik **Simpan Perubahan**.
- **Profil Kota**: Mengatur judul seksi dan kartu profil di beranda, serta menyediakan tombol akses langsung menuju **CMS 7 Halaman Detail Profil Kota** (`/admin/pengaturan/profil/[slug]`: *Sejarah*, *Visi & Misi*, *Lambang*, *Geografi*, *Sosial Ekonomi*, *Dalam Angka*, dan *UKS*). Pada halaman editor profil, `SUPER_ADMIN` dapat memperbarui gambar hero, narasi teks, gambar pendukung, linimasa nomenklatur, galeri pimpinan daerah, makna elemen lambang, serta publikasi unggulan BPS, atau menekan **Reset ke Bawaan**.
- **Media & GPR**: Mengatur tautan video profil YouTube resmi (otomatis dinormalisasi ke format *embed*) dan identitas/tautan widget **GPR Komdigi**.
- **Daftar OPD**: Mengelola kategori layanan, daftar instansi/OPD, tautan situs, logo, serta sub-layanan (termasuk puskesmas/kecamatan/kelurahan).
- **Mitra / Partner**: Mengelola daftar logo dan tautan mitra pemerintah yang berjalan di bagian bawah beranda.
- **Header & Footer**: Mengatur logo header/footer, label instansi, moto, deskripsi footer, alamat & tautan peta, nomor telepon, email resmi, tautan media sosial, serta **Tautan Terkait di Footer**:
  1. Pada bagian **Tautan Terkait di Footer**, indikator kuota **`(X / 5)`** menunjukkan jumlah tautan aktif dari batas maksimal **5 tautan**.
  2. Klik **Tambah Tautan**, isi **Nama Lembaga**, **URL Tujuan**, dan **Logo Tautan** *(opsional)*. Saat kuota mencapai **`(5 / 5)`**, tombol **Tambah Tautan** otomatis dinonaktifkan hingga salah satu tautan dihapus.
  3. Klik **Simpan Perubahan** untuk menerapkan ke portal publik (setiap tab juga menyediakan tombol **Reset ke Bawaan** jika ingin mengembalikan konfigurasi default).

### 6.6. Manajemen User & Hierarki Super Admin (`/admin/users`)

Menu **Manajemen User** digunakan oleh `SUPER_ADMIN` untuk menambah akun staf baru, mengubah data/jabatan, mereset kata sandi sementara, menonaktifkan/mengaktifkan akses, serta menghapus akun.

#### A. Hierarki Super Admin Utama vs Super Admin 2
Untuk menjaga keamanan tata kelola akun tingkat tertinggi, sistem membagi peran `SUPER_ADMIN` ke dalam dua tingkatan:
- **Super Admin Utama**: Hanya boleh ada **1 akun** di seluruh sistem (ditandai dengan lencana hijau **`Utama`** di samping lencana **`Super Admin`** pada kolom Jabatan). Memegang kewenangan penuh atas seluruh akun, termasuk pengelolaan sesama `SUPER_ADMIN`.
- **Super Admin 2 (Cadangan Operasional)**: Akun `SUPER_ADMIN` tambahan yang dibuat oleh Super Admin Utama (tanpa lencana `Utama`). Dapat menjalankan seluruh operasional portal harian serta mengelola akun `ADMIN_BERITA`, `ADMIN_PENGUMUMAN`, dan `REPORTER`, namun tidak dapat mengutak-atik akun `SUPER_ADMIN` lain.

| Aksi / Kewenangan | Super Admin Utama (`Utama`) | Super Admin 2 |
| :--- | :---: | :---: |
| **Akses seluruh menu CMS (Berita, Pengumuman, Transparansi, Banner, Pengaturan)** | Ya | Ya |
| **Mengelola akun `ADMIN_BERITA`, `ADMIN_PENGUMUMAN`, dan `REPORTER` (Tambah, Edit, Reset Sandi, Nonaktifkan, Hapus)** | Ya | Ya |
| **Mengedit nama & email akun sendiri** | Ya | Ya |
| **Membuat akun `SUPER_ADMIN` baru atau mempromosikan user menjadi `SUPER_ADMIN`** | Ya *(wajib konfirmasi sandi)* | Tidak *(opsi `Super Admin` disembunyikan)* |
| **Mengedit, mereset sandi, menonaktifkan, atau menghapus akun `SUPER_ADMIN` lain** | Ya *(kecuali akun Utama)* | Tidak *(tombol aksi dinonaktifkan)* |

#### B. Menambah User Baru & Konfirmasi Ulang Kata Sandi (*Re-authentication*)
1. Klik tombol hijau **Tambah User Baru** di kanan atas halaman **Manajemen User**.
2. Isi **Nama Lengkap**, **Alamat Email** kedinasan, pilih **Jabatan**, lalu isi **Kata Sandi Sementara** (atau klik **Buat Sandi Acak**).
   - Bagi **Super Admin 2**, pilihan jabatan menampilkan **Reporter**, **Admin Berita**, dan **Admin Pengumuman** (opsi **Super Admin** disembunyikan).
3. **Khusus Super Admin Utama saat memilih jabatan `Super Admin`**:
   - Sistem akan menampilkan kotak peringatan keamanan serta kolom wajib **Konfirmasi Kata Sandi Anda (Super Admin Utama)** lengkap dengan tombol ikon mata untuk menampilkan/menyembunyikan sandi.
   - Masukkan kata sandi login Anda saat ini untuk memverifikasi identitas. Jika sandi konfirmasi kosong atau salah, pembuatan akun akan ditolak.
   - Untuk pembuatan akun **`Admin Berita`**, **`Admin Pengumuman`**, dan **`Reporter`**, kolom konfirmasi sandi ini **tidak muncul** dan tidak diperlukan.
4. Klik **Simpan Akun**. Setelah berhasil, dialog **Akun Baru Berhasil Dibuat** akan menampilkan ringkasan kredensial sementara (termasuk **Peran** dan **URL Login khusus gerbang peran** akun tersebut) beserta tombol **Salin Info Login**. Pengguna baru wajib mengganti sandi saat pertama kali masuk.

#### C. Mengedit Data, Mempromosikan Jabatan, Reset Sandi, & Status Akun
1. **Edit Data & Jabatan**: Klik **Edit** pada baris pengguna untuk memperbarui nama, email, atau jabatan.
   - Jika jabatan pengguna lain diubah, seluruh sesi aktif pengguna tersebut otomatis dihentikan agar hak akses baru langsung berlaku saat login ulang (gunakan gerbang login sesuai jabatan barunya).
   - Apabila **Super Admin Utama** mempromosikan akun non-`SUPER_ADMIN` menjadi **`Super Admin`**, sistem juga mewajibkan pengisian **Konfirmasi Kata Sandi Anda (Super Admin Utama)**.
2. **Reset Sandi**: Klik **Reset Sandi** untuk menetapkan kata sandi sementara baru (tidak boleh sama dengan riwayat sandi akun tersebut). Seluruh sesi aktif pengguna akan dicabut, dialog ringkasan menampilkan **URL Login khusus gerbang peran** beserta tombol **Salin Info Login**, dan pengguna wajib mengganti sandi pada login berikutnya.
3. **Nonaktifkan / Aktifkan Akun**: Klik **Nonaktifkan** untuk membekukan akses login pengguna secara langsung dan mencabut seluruh sesi aktifnya, atau **Aktifkan** untuk memulihkan akses.
4. **Hapus Akun**: Klik **Hapus** untuk menghapus akun secara permanen. Apabila akun tersebut pernah menulis berita, seluruh arsip berita tetap aman tersimpan di portal dengan nama penulis yang sudah tercatat.

#### D. Verifikasi 2 Langkah Google Authenticator (*TOTP Step-Up*)

Untuk meningkatkan keamanan pengelolaan akun, setiap `SUPER_ADMIN` dapat mengaktifkan **Google Authenticator (TOTP)** sebagai verifikasi *step-up* tambahan:
1. **Cara Mengaktifkan**:
   - Buka **Edit Profil** (`/admin/profil`) lalu gulir ke kartu **Keamanan 2 Langkah (Google Authenticator)**.
   - Klik tombol aktivasi untuk menampilkan **QR Code** (dan kunci manual cadangan).
   - Pindai QR Code menggunakan aplikasi **Google Authenticator** (atau aplikasi autentikator TOTP sejenis) di ponsel Anda.
   - Masukkan **kode 6 digit** yang tampil di aplikasi autentikator lalu konfirmasi. Setelah berhasil, status berubah menjadi **Aktif**.
2. **Aksi yang Dilindungi *Step-Up* TOTP**:
   - Saat TOTP aktif pada akun Anda, sistem akan menampilkan jendela verifikasi **Kode Google Authenticator (6 digit)** sebelum mengeksekusi aksi sensitif di Manajemen User:
     - **Tambah User Baru**
     - **Edit Data / Jabatan User**
     - **Reset Sandi User**
   - Setelah satu kali terverifikasi, sesi *step-up* tetap berlaku selama **10 menit**, sehingga Anda tidak perlu memasukkan kode ulang saat melakukan beberapa aksi beruntun dalam rentang waktu tersebut.
   - Apabila TOTP **belum diaktifkan**, mekanisme *fallback* berupa konfirmasi kata sandi **Super Admin Utama** tetap berlaku saat menambah atau mempromosikan akun `SUPER_ADMIN`.
3. **Batas Percobaan & Pemulihan**:
   - Apabila kode 6 digit salah dimasukkan **5 kali berturut-turut**, verifikasi TOTP akan terkunci sementara selama **15 menit**.
   - Jika perangkat ponsel hilang atau rusak, administrator server dapat mereset TOTP akun tersebut melalui CLI `pnpm run reset:totp -- <email_super_admin>` (lihat `docs/DEPLOYMENT.md` Bagian 8.4).

> **Proteksi Keamanan Akun Super Admin**:
> 1. Akun **Super Admin Utama** tidak dapat diturunkan jabatannya, dinonaktifkan, maupun dihapus oleh siapa pun.
> 2. Setiap akun `SUPER_ADMIN` tidak dapat mengubah jabatan, menonaktifkan, atau menghapus akunnya sendiri yang sedang digunakan.
> 3. Pada tampilan **Super Admin 2**, seluruh tombol aksi (**Edit**, **Reset Sandi**, **Nonaktifkan/Aktifkan**, dan **Hapus**) pada baris akun `SUPER_ADMIN` lain otomatis dinonaktifkan dengan keterangan *"Hanya dapat dikelola oleh Super Admin Utama"*.

---

## 7. Fitur Aksesibilitas Portal Publik: Pembaca Suara (*Text-to-Speech*)

Untuk mendukung aksesibilitas bagi pengunjung (termasuk penyandang disabilitas netra maupun pengguna yang ingin mendengarkan konten portal), halaman publik dilengkapi fitur **Pembaca Suara** berbasis *Web Speech API* bawaan browser:

1. **Panel Kontrol Mengambang (*Pembaca Suara*)**:
   - Terletak di **pojok kiri bawah** seluruh halaman publik. Klik tombol ikon pengeras suara untuk membuka panel **Pembaca Suara**.
   - **Mode Suara**: Sakelar utama untuk mengaktifkan atau menonaktifkan pembacaan suara. Preferensi ini tersimpan antar halaman saat pengunjung berpindah rute.
   - **Baca saat Kursor Diarahkan (*Hover*)**: Opsi agar teks menu, kartu, atau judul tertentu dibacakan otomatis saat kursor diarahkan ke elemen tersebut.
   - **Kecepatan Bicara**: Tersedia 3 pilihan kecepatan — **Lambat** (`0.85x`), **Normal** (`1x`), dan **Cepat** (`1.25x`).
   - **Tombol Berhenti**: Menghentikan pembacaan suara yang sedang berlangsung kapan saja.
2. **Tombol "Dengarkan Artikel" pada Berita & Pengumuman**:
   - Pada halaman detail **Berita** (`/berita/[slug]`) dan **Pengumuman** (`/pengumuman/[slug]`), tersedia tombol **Dengarkan Artikel** untuk membacakan judul beserta seluruh isi artikel secara berurutan.
   - Selama artikel dibacakan, tombol berubah menjadi kontrol **Jeda / Lanjutkan** dan **Berhenti**.
3. **Catatan Kompatibilitas Browser**:
   - Fitur menggunakan mesin suara (*SpeechSynthesis*) bawaan sistem operasi/peramban pengunjung (memprioritaskan suara bahasa Indonesia `id-ID` bila tersedia). Apabila browser tidak mendukung, panel akan menampilkan keterangan bahwa pembaca suara bawaan belum didukung.
