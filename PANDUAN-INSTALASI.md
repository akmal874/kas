# Panduan Instalasi untuk Sekolah Baru
## Laporan Dana Bantuan Revitalisasi SMK

Aplikasi ini adalah halaman web untuk mencatat dan menampilkan penggunaan Dana Bantuan
Revitalisasi SMK secara terbuka. Pemasangannya **gratis**:

| Bagian | Layanan | Fungsi |
|---|---|---|
| Tempat data | **Supabase** | Menyimpan transaksi, foto bukti, logo, dan akun login pengelola |
| Tempat halaman web | **GitHub Pages** | Menampilkan aplikasi di internet (alamat `https://namaakun.github.io/namarepo/`) |

Setiap sekolah **wajib memakai akun Supabase dan akun GitHub sendiri**, sehingga data
antarsekolah terpisah dan tidak saling terlihat.

Perkiraan waktu: **30–45 menit**. Ikuti langkah secara berurutan.

---

## Daftar Isi

**Bagian A — Untuk pemberi aplikasi** (yang membagikan aplikasi ke sekolah lain)
- [A1. Menyiapkan paket aplikasi](#a1-menyiapkan-paket-aplikasi)

**Bagian B — Untuk sekolah baru**
1. [Yang perlu disiapkan](#1-yang-perlu-disiapkan)
2. [Membuat project Supabase](#2-membuat-project-supabase)
3. [Membuat database (jalankan setup.sql)](#3-membuat-database-jalankan-setupsql)
4. [Membuat akun pengelola](#4-membuat-akun-pengelola)
5. [Mengambil alamat & kunci Supabase](#5-mengambil-alamat--kunci-supabase)
6. [Mengisi js/config.js](#6-mengisi-jsconfigjs)
7. [Membuat repository GitHub & mengunggah aplikasi](#7-membuat-repository-github--mengunggah-aplikasi)
8. [Mengaktifkan GitHub Pages](#8-mengaktifkan-github-pages)
9. [Menjaga Supabase tetap aktif (Keep Alive)](#9-menjaga-supabase-tetap-aktif-keep-alive)
10. [Pengaturan awal di aplikasi](#10-pengaturan-awal-di-aplikasi)
11. [Daftar periksa akhir](#11-daftar-periksa-akhir)
12. [Penggunaan sehari-hari](#12-penggunaan-sehari-hari)
13. [Memperbarui aplikasi ke versi terbaru](#13-memperbarui-aplikasi-ke-versi-terbaru)
14. [Pemecahan masalah](#14-pemecahan-masalah)
15. [Catatan keamanan](#15-catatan-keamanan)

---

# Bagian A — Untuk Pemberi Aplikasi

## A1. Menyiapkan paket aplikasi

Lakukan ini **pada salinan**, jangan pada folder aplikasi sekolah Anda sendiri.

1. Salin (copy) seluruh folder aplikasi, misalnya `kas`, lalu beri nama baru, misalnya
   `laporan-revitalisasi`.
2. Di folder salinan, **hapus folder tersembunyi `.git`**.
   - Windows: buka folder → tab **View/Tampilan** → centang **Hidden items** agar `.git`
     terlihat → hapus.
   - Folder ini berisi riwayat repository Anda; jika ikut terbawa, salinan masih
     tersambung ke repository Anda.
3. **Hapus file `sql/pembaruan-pengaturan.sql`.** File ini khusus untuk database sekolah
   pemberi aplikasi dan berisi datanya (nama kepala sekolah, bendahara, toko, dll).
4. Buka `js/config.js`, ganti dua baris kredensial menjadi isian kosong:
   ```js
   SUPABASE_URL:      "ISI_PROJECT_URL",
   SUPABASE_ANON_KEY: "ISI_ANON_KEY",
   ```
   Jangan bagikan alamat dan kunci Supabase sekolah Anda.
5. (Opsional) Hapus `demo.html` dan `assets/logo.png`. Logo sekolah baru diunggah lewat
   menu **Pengaturan**, jadi file logo lama tidak dipakai.
6. Kompres folder menjadi ZIP (klik kanan → **Send to → Compressed (zipped) folder**),
   lalu kirim ZIP tersebut beserta panduan ini ke sekolah tujuan.

> Isi paket yang benar: `index.html`, `README.md`, `PANDUAN-INSTALASI.md`, folder `.github`,
> `assets`, `css`, `js`, dan `sql` (berisi `setup.sql` saja).

---

# Bagian B — Untuk Sekolah Baru

## 1. Yang perlu disiapkan

- **File ZIP aplikasi** dari pemberi aplikasi. Ekstrak (klik kanan → **Extract All**).
- **Email sekolah/operator** yang aktif, untuk membuat akun.
- **Akun GitHub** — daftar gratis di https://github.com
  - Nama akun akan menjadi bagian alamat web, misalnya akun `smkn1contoh` →
    `https://smkn1contoh.github.io/...`. Pilih nama yang mudah dikenali.
- **Akun Supabase** — daftar gratis di https://supabase.com (paling mudah: **Continue with
  GitHub** memakai akun GitHub di atas).
- **Logo sekolah** (PNG/JPG, sebaiknya persegi).
- Data awal: nama sekolah, kota/kabupaten, tahun anggaran, pagu anggaran, nama & NIP
  kepala sekolah dan bendahara, daftar penanggung jawab, toko/rekanan, dan pekerjaan upah.
- Browser **Google Chrome** atau **Microsoft Edge** di komputer/laptop.

Isi folder setelah diekstrak:
```
laporan-revitalisasi/
├── index.html              Halaman aplikasi
├── PANDUAN-INSTALASI.md    Panduan ini
├── README.md
├── .github/workflows/
│   └── keepalive.yml       Penjaga agar Supabase tidak tidur (langkah 9)
├── assets/                 Gambar
├── css/style.css           Tampilan
├── js/
│   ├── config.js           ← SATU-SATUNYA file yang perlu Anda ubah (langkah 6)
│   └── (file lain)         Jangan diubah
└── sql/
    └── setup.sql           Skrip pembuatan database (langkah 3)
```

> Folder `.github` diawali titik. Di Windows terkadang tidak terlihat; pastikan **Hidden
> items** dicentang agar ikut terunggah ke GitHub.

---

## 2. Membuat project Supabase

1. Buka https://supabase.com → **Sign in** / **Start your project**.
2. Jika diminta membuat **Organization**, isi nama sekolah, pilih paket **Free**.
3. Klik **New project**, isi:
   - **Project name**: misalnya `laporan-revitalisasi`.
   - **Database Password**: klik **Generate a password**, lalu **salin dan simpan** di
     tempat aman (tidak dipakai di aplikasi, tapi diperlukan untuk keperluan lanjutan).
   - **Region**: pilih **Southeast Asia (Singapore)** agar cepat dari Indonesia.
4. Klik **Create new project**, tunggu 1–3 menit sampai dashboard siap.

---

## 3. Membuat database (jalankan setup.sql)

Langkah ini membuat semua tabel, aturan keamanan, dan tempat penyimpanan foto
sekaligus. **Tidak ada yang perlu diubah di file SQL.**

1. Di dashboard Supabase, menu kiri → **SQL Editor**.
2. Klik **New query** (atau tanda **+**).
3. Di komputer, buka `sql/setup.sql` dengan **Notepad** (klik kanan → Open with → Notepad).
4. Tekan **Ctrl+A** (pilih semua) → **Ctrl+C** (salin).
5. Kembali ke SQL Editor, klik di area editor → **Ctrl+V** (tempel).
6. Klik **Run** (kanan bawah) atau tekan **Ctrl+Enter**.
7. Jika muncul peringatan *"potentially destructive operation"*, klik **Run this query**
   (skrip ini aman, tidak menghapus data).
8. Pastikan muncul **Success. No rows returned**.

Yang dibuat oleh skrip ini:

| Nama | Isi |
|---|---|
| Tabel `pengaturan` | Identitas sekolah, tahun, pagu, penanda tangan, daftar pilihan (1 baris, masih kosong) |
| Tabel `transaksi` | Semua transaksi pemasukan & pengeluaran (masih kosong) |
| Aturan keamanan (RLS) | Publik hanya bisa **melihat**; hanya pengelola yang login yang bisa **mengubah** |
| Storage bucket `bukti` | Tempat foto bukti transaksi dan logo sekolah |

Cara memeriksa:
- Menu **Table Editor** → ada tabel `pengaturan` (1 baris) dan `transaksi` (kosong).
- Menu **Storage** → ada bucket `bukti` berlabel **Public**.

> Skrip ini aman dijalankan ulang. Jika ragu apakah sudah berhasil, jalankan sekali lagi.

---

## 4. Membuat akun pengelola

Pengelola (biasanya bendahara/operator) login untuk menambah dan mengubah data.

1. Menu kiri → **Authentication** → **Users**.
2. Klik **Add user** → **Create new user**.
3. Isi **Email** dan **Password** pengelola. **Centang "Auto Confirm User"**.
4. Klik **Create user**. Ulangi jika pengelola lebih dari satu orang.

**Wajib — matikan pendaftaran bebas** agar orang lain tidak bisa membuat akun sendiri:

1. **Authentication** → **Sign In / Providers** (pada versi lama: **Providers** → **Email**).
2. Matikan **Allow new users to sign up** (atau **Enable sign-ups**).
3. Klik **Save**.

> Semua akun pengelola memiliki hak yang sama (tambah, ubah, hapus transaksi, dan ubah
> pengaturan). Berikan hanya kepada orang yang bertanggung jawab.

---

## 5. Mengambil alamat & kunci Supabase

Aplikasi perlu dua nilai: **Project URL** dan **anon key**.

1. Klik tombol **Connect** di bagian atas dashboard, **atau** buka
   **Project Settings** (ikon gerigi) → **API** / **Data API** / **API Keys**.
2. Salin **Project URL**, bentuknya:
   ```
   https://abcdefghijklmnop.supabase.co
   ```
3. Salin kunci publik, salah satu dari:
   - **anon public** (tab **Legacy API keys**), bentuknya panjang diawali `eyJhbGciOi...`
   - atau **Publishable key**, diawali `sb_publishable_...`
4. Tempel keduanya sementara di Notepad.

> ⚠️ **Jangan** memakai kunci **service_role** atau **Secret key** (`sb_secret_...`).
> Kunci tersebut membuka akses penuh ke database dan tidak boleh ada di aplikasi.

---

## 6. Mengisi js/config.js

1. Di folder aplikasi, buka `js/config.js` dengan Notepad.
2. Ganti isi tanda kutip pada dua baris berikut:
   ```js
   window.APP_CONFIG = {
     SUPABASE_URL:      "https://abcdefghijklmnop.supabase.co",   // ← Project URL
     SUPABASE_ANON_KEY: "eyJhbGciOi...........",                   // ← anon / publishable key
     BUCKET:            "bukti",
     COMPRESS_MAX_SIDE: 1280,
     COMPRESS_QUALITY:  0.7
   };
   ```
3. Perhatikan:
   - Tanda kutip `"` di awal dan akhir harus tetap ada.
   - Tidak boleh ada spasi atau baris baru di dalam kunci.
   - Koma `,` di akhir baris jangan terhapus.
   - Baris lain (`BUCKET`, `COMPRESS_...`) jangan diubah.
4. **Save** (Ctrl+S).

Ini satu-satunya file yang perlu diubah. Nama sekolah, tahun, logo, dan lainnya diisi
nanti lewat menu **Pengaturan** di aplikasi.

---

## 7. Membuat repository GitHub & mengunggah aplikasi

### 7a. Membuat repository

1. Login di https://github.com → klik **+** (kanan atas) → **New repository**.
2. **Repository name**: nama pendek tanpa spasi, misalnya `laporan-revitalisasi`.
   Nama ini menjadi bagian alamat web.
3. Pilih **Public** (GitHub Pages gratis hanya untuk repository Public).
4. **Jangan** centang *Add a README file*.
5. Klik **Create repository**.

### 7b. Mengunggah file — pilih salah satu cara

**Cara 1 — Lewat browser (tanpa install apa pun)**

1. Di halaman repository yang baru, klik tautan **uploading an existing file**.
2. Buka folder aplikasi di File Explorer, **pilih semua isinya** (Ctrl+A) — termasuk
   folder `.github` — lalu **seret** ke halaman browser.
   - Yang diseret adalah **isi folder** (`index.html`, `js`, `css`, …), **bukan** folder
     induknya. Jika foldernya yang diseret, alamat web akan salah.
3. Tunggu sampai semua file tampil di daftar, lalu klik **Commit changes**.
4. Periksa: di halaman utama repository harus langsung terlihat `index.html`, folder
   `js`, `css`, `sql`, `assets`, dan `.github`.
   - Jika folder `.github` tidak ikut terunggah, lihat langkah 9 bagian *Jika folder
     .github tidak ada*.

**Cara 2 — Lewat GitHub Desktop (disarankan jika akan sering memperbarui)**

1. Unduh & pasang GitHub Desktop dari https://desktop.github.com, login dengan akun GitHub.
2. **File** → **Clone repository** → pilih repository yang baru dibuat → tentukan lokasi
   (misalnya `Documents\GitHub`) → **Clone**.
3. Salin **seluruh isi** folder aplikasi ke folder hasil clone tersebut.
4. Kembali ke GitHub Desktop: semua file tampil di daftar **Changes**.
5. Di kolom **Summary** (kiri bawah) tulis misalnya `Pemasangan awal` → klik
   **Commit to main** → klik **Push origin** (atas).

---

## 8. Mengaktifkan GitHub Pages

1. Di repository GitHub → **Settings** (tab paling kanan) → menu kiri **Pages**.
2. **Build and deployment** → **Source**: pilih **Deploy from a branch**.
3. **Branch**: pilih `main`, folder `/ (root)` → **Save**.
4. Tunggu 1–3 menit, lalu muat ulang halaman Settings → Pages. Akan muncul:
   ```
   Your site is live at https://NAMAAKUN.github.io/NAMAREPO/
   ```
5. Buka alamat tersebut. Aplikasi tampil dengan tulisan **"Nama sekolah belum diatur"** —
   ini normal karena pengaturan belum diisi.

Proses unggah bisa dipantau di tab **Actions** (tanda ✓ hijau = selesai).

> Alamat ini yang dibagikan ke publik (guru, komite, orang tua, dinas).

---

## 9. Menjaga Supabase tetap aktif (Keep Alive)

Project Supabase gratis akan **dijeda (paused) otomatis** jika tidak diakses selama
±7 hari. Aplikasi sudah dilengkapi penjaga otomatis (`.github/workflows/keepalive.yml`)
yang mengakses database setiap **Senin & Kamis**. Agar berjalan, isi dua *secret*:

1. Repository GitHub → **Settings** → menu kiri **Secrets and variables** → **Actions**.
2. Klik **New repository secret**:
   - **Name**: `SUPABASE_URL`
   - **Secret**: Project URL (sama dengan di `config.js`)
   - **Add secret**
3. Klik **New repository secret** lagi:
   - **Name**: `SUPABASE_ANON_KEY`
   - **Secret**: anon / publishable key (sama dengan di `config.js`)
   - **Add secret**
4. Uji: tab **Actions** → pilih **Supabase Keep Alive** di kiri → **Run workflow** →
   **Run workflow**. Tunggu ±30 detik; tanda ✓ hijau berarti berhasil.
   - Jika muncul tombol **I understand my workflows, go ahead and enable them**, klik dulu.

**Jika folder .github tidak ada** di repository (tidak ikut terunggah):
1. Di halaman repository → **Add file** → **Create new file**.
2. Pada kolom nama file ketik persis: `.github/workflows/keepalive.yml`
3. Buka file `keepalive.yml` dari folder aplikasi dengan Notepad, salin semua isinya,
   tempel ke editor GitHub → **Commit changes**.

> Jika suatu saat project tetap terjeda: buka dashboard Supabase → klik **Restore project**.
> Data tidak hilang.

---

## 10. Pengaturan awal di aplikasi

Buka alamat GitHub Pages, lalu:

### 10a. Login
Klik **Masuk Pengelola** (kanan atas) → isi email & password dari langkah 4.
Akan muncul banner **"Lengkapi pengaturan sekolah"** dan tombol **Pengaturan** di kanan atas.

### 10b. Menu Pengaturan
Klik **Pengaturan**. Ada tiga tab; isi semuanya lalu klik **Simpan**.

**Tab 1 — Identitas Sekolah**
| Isian | Contoh | Keterangan |
|---|---|---|
| Nama sekolah | SMK Negeri 1 Contoh | Tampil di kop aplikasi, cetak, dan Excel |
| Kota / Kabupaten | Makassar | Dipakai di tempat & tanggal tanda tangan |
| Tahun anggaran | 2026 | Menentukan judul dan daftar bulan |
| Logo | (unggah file) | Otomatis diperkecil; tampil di kop dan hasil cetak |
| Link Google Drive Dokumentasi | https://drive.google.com/... | Opsional. Jika kosong, tombol **Dokumentasi** disembunyikan |

**Tab 2 — Penanda Tangan**
- Nama & NIP **Kepala Sekolah** dan **Bendahara**. NIP hanya angka, boleh dikosongkan.
- Pratinjau di bawahnya menunjukkan tampilan tanda tangan pada hasil cetak.

**Tab 3 — Daftar Pilihan** (muncul sebagai pilihan saat input transaksi)
- **Penanggung jawab** — nama-nama guru/staf yang bertanggung jawab atas belanja.
- **Toko/Rekanan** — toko bangunan, CV, penyedia sewa/jasa yang sering dipakai.
- **Pekerjaan (Upah)** — nama paket pekerjaan, misalnya *Rehab Ruang Kelas*,
  *Pembangunan Toilet*. Tulis tanpa kata "Upah" (ditambahkan otomatis).
- Tambah dengan mengetik lalu **Enter** atau klik tombol tambah.
- Nama yang sudah dipakai transaksi diberi tanda **"dipakai N"** dan tidak bisa dihapus,
  tetapi ejaannya masih bisa diperbaiki.

Setelah **Simpan**, banner hilang dan kop aplikasi menampilkan nama sekolah & logo.

### 10c. Pagu anggaran
Pada kotak **Pagu Anggaran** klik **Ubah** → isi total dana bantuan sesuai SK/juknis → simpan.

### 10d. Transaksi pertama
Klik **Tambah Transaksi**:
- **Pemasukan** — dana yang ditarik dari rekening bank ke kas bendahara.
- **Pengeluaran** — pilih kategori **Barang / Upah / Sewa / Jasa**, isi uraian, nominal,
  toko/rekanan (atau **+ Toko/rekanan lain…**), penanggung jawab, dan unggah foto bukti
  (otomatis dikompres). Transaksi tetap bisa disimpan walau bukti menyusul.

---

## 11. Daftar periksa akhir

Centang semuanya sebelum alamat dibagikan:

- [ ] Halaman terbuka di alamat GitHub Pages tanpa pesan error.
- [ ] Nama sekolah, tahun, dan logo tampil di kop.
- [ ] Bisa login sebagai pengelola.
- [ ] Bisa menambah transaksi + foto bukti, dan foto bisa dibuka.
- [ ] **Cetak** menampilkan kop, logo, nama & NIP penanda tangan, serta kota.
- [ ] **Ekspor Excel** mengunduh file `Laporan-Revitalisasi-SMK-TAHUN.xlsx`.
- [ ] Dibuka di **jendela penyamaran/incognito** (tanpa login): data terlihat, tetapi
      tombol tambah/ubah/hapus/pengaturan **tidak** muncul.
- [ ] Coba daftar akun baru tidak bisa (pendaftaran bebas sudah dimatikan).
- [ ] Workflow **Supabase Keep Alive** di tab Actions bertanda ✓ hijau.

---

## 12. Penggunaan sehari-hari

**Publik (tanpa login):** melihat ringkasan, tabel transaksi, **Lihat Rekap** (per bulan,
per toko/penerima, per kategori Barang/Upah/Sewa/Jasa, per pekerjaan upah), filter bulan/kategori,
pencarian (uraian, toko, atau nominal), **Cetak**, **Unduh PDF**, **Ekspor Excel**, dan
**Dokumentasi**. Kolom keterangan tidak ditampilkan untuk publik.

**Pengelola (login):**
- **Tambah / Ubah / Hapus** transaksi.
- **Peringatan data belum lengkap** (misalnya transaksi tanpa bukti) → klik **Tampilkan**.
- **Bersihkan Bukti**: menghapus file foto yang tidak lagi dipakai transaksi mana pun,
  untuk menghemat kuota penyimpanan.
- **Pengaturan**: mengubah identitas, penanda tangan, dan daftar pilihan kapan saja.

**Tips mencetak:** di dialog cetak pilih ukuran **A4**, orientasi **Landscape**, dan
aktifkan **Background graphics / Grafis latar belakang** agar warna ikut tercetak.

**Kuota gratis Supabase** (cukup untuk pemakaian sekolah): database 500 MB, penyimpanan
file 1 GB. Foto bukti otomatis dikompres (±100–300 KB per foto).

---

## 13. Memperbarui aplikasi ke versi terbaru

Jika pemberi aplikasi mengirim versi baru:

1. Ekstrak ZIP versi baru.
2. Salin semua file versi baru ke folder aplikasi Anda (atau unggah lewat browser),
   **KECUALI `js/config.js`** — file ini berisi kunci Supabase Anda, jangan ditimpa.
3. Jika ada file SQL baru dengan petunjuk khusus, jalankan di **SQL Editor** **sebelum**
   mengunggah file aplikasi. Menjalankan ulang `sql/setup.sql` versi terbaru selalu aman.
4. Unggah ke GitHub (Cara 1: upload ulang file → Commit; Cara 2: GitHub Desktop →
   Commit to main → Push origin).
5. Tunggu 1–3 menit, buka aplikasi, tekan **Ctrl+Shift+R** (muat ulang tanpa cache).

Data transaksi, foto, dan pengaturan **tidak hilang** saat aplikasi diperbarui, karena
semuanya tersimpan di Supabase, bukan di GitHub.

---

## 14. Pemecahan masalah

**Muncul "Supabase belum dikonfigurasi".**
→ `js/config.js` belum diisi atau masih berisi `ISI_PROJECT_URL`. Ulangi langkah 6, lalu
unggah ulang file tersebut ke GitHub.

**Muncul "Gagal memuat data".**
→ Periksa: (1) Project URL/kunci di `config.js` salah ketik atau terpotong; (2) `setup.sql`
belum dijalankan (langkah 3); (3) project Supabase sedang dijeda → **Restore project**.

**Alamat GitHub Pages menampilkan 404.**
→ Tunggu 3 menit lalu muat ulang. Pastikan `index.html` berada di halaman utama
repository (bukan di dalam subfolder) dan Pages diatur ke branch `main` / `(root)`.

**Halaman tampil berantakan / tanpa warna.**
→ Folder `css` atau `js` tidak ikut terunggah. Periksa isi repository.

**Tidak bisa login ("Invalid login credentials").**
→ Periksa email/password; pastikan user dibuat dengan **Auto Confirm User** (langkah 4).
Jika lupa password: Supabase → **Authentication → Users** → titik tiga pada user →
hapus, lalu buat ulang.

**Foto bukti / logo gagal diunggah.**
→ Pastikan `setup.sql` sudah dijalankan sampai selesai (bucket `bukti` dibuat olehnya).
Jalankan ulang jika perlu.

**Perubahan tidak muncul setelah diunggah.**
→ Tunggu tanda ✓ hijau di tab **Actions**, lalu tekan **Ctrl+Shift+R**. Di HP: tutup
tab dan buka ulang, atau hapus cache browser.

**Workflow Keep Alive gagal (tanda ✗ merah).**
→ Nama secret harus persis `SUPABASE_URL` dan `SUPABASE_ANON_KEY` (huruf besar semua),
isinya tanpa spasi atau tanda kutip.

**Warna tidak ikut tercetak.**
→ Aktifkan **Background graphics** di dialog cetak.

---

## 15. Catatan keamanan

- **anon / publishable key** memang dirancang untuk berada di aplikasi web dan aman
  dilihat publik; data dilindungi aturan keamanan (RLS) yang dibuat `setup.sql`.
- **Jangan pernah** menaruh **service_role key** atau **Secret key** di aplikasi, GitHub,
  atau mengirimnya lewat chat.
- Pastikan **pendaftaran bebas dimatikan** (langkah 4).
- Gunakan password pengelola yang kuat dan jangan dibagikan.
- Simpan **Database Password** Supabase di tempat aman.
- Saat memberikan aplikasi ke sekolah lain, ikuti **Bagian A** — jangan sertakan folder
  `.git`, kunci Supabase Anda, atau `sql/pembaruan-pengaturan.sql`.
