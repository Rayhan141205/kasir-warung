# Kasir Warung

<p align="left">
  <img src="https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Express-000000?style=flat&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Prisma-2D3748?style=flat&logo=prisma&logoColor=white" alt="Prisma" />
  <img src="https://img.shields.io/badge/PostgreSQL_16-4169E1?style=flat&logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white" alt="Docker" />
</p>

Aplikasi *Point of Sale* (POS) *full-stack* berbasis web untuk menggantikan pencatatan manual di warung sembako. Dibangun dengan fokus pada keakuratan perhitungan laba riil, pengelolaan kasbon pelanggan, pemisahan hak akses (*role-based access control*), dan konsistensi data transaksi.

---

## Latar Belakang & Tujuan

Di operasional warung kecil sehari-hari, pencatatan di buku tulis sering menimbulkan selisih stok, piutang kasbon yang terlewat, dan kesulitan menghitung keuntungan bersih karena tercampur dengan uang modal. **Kasir Warung** hadir sebagai aplikasi kasir sederhana namun aman yang bisa dijalankan secara lokal maupun di-*deploy* ke server untuk memantau penjualan, stok, dan piutang dari satu tempat.

---

## Fitur Utama

* **Setup Awal & Autentikasi Aman**
  * Setup akun **Owner** hanya tersedia satu kali saat database masih kosong dan otomatis terkunci setelah akun pertama dibuat, dilengkapi *recovery code*.
  * Login berbasis *username* dengan manajemen sesi di backend, validasi input menggunakan **Zod**, serta pembatasan percobaan (*rate limiting*) menggunakan `express-rate-limit`.
* **Role-Based Access Control (RBAC)**
  * Pemisahan hak akses antara **`owner`** dan **`kasir`** baik di sisi frontend maupun backend.
  * Akun **`kasir`** difokuskan untuk transaksi di `/kasir` dan dibatasi agar tidak bisa mengakses halaman manajemen barang (`/barang`) maupun laporan keuangan (`/laporan`).
* **Manajemen Barang & Stok (`/barang`)**
  * Pengelolaan data produk, harga modal, harga jual, dan jumlah stok yang tersimpan secara persisten di PostgreSQL.
* **Transaksi Kasir (`/kasir`)**
  * Mendukung metode pembayaran **Tunai**, **QRIS**, dan **Kasbon**.
  * Pengurangan stok otomatis saat *checkout* dan perlindungan *idempotency* menggunakan `clientTxId` untuk mencegah transaksi ganda akibat klik berulang atau gangguan jaringan.
* **Manajemen Kasbon / Piutang (`/kasbon`)**
  * Pencatatan hutang pelanggan dari transaksi Kasbon beserta dukungan pembayaran cicilan sebagian dengan pembaruan sisa piutang secara otomatis.
* **Laporan Laba-Rugi & Mekanisme Void (`/laporan`)**
  * Rekap **Omzet**, **Laba Kotor Riil** (selisih harga jual dan harga modal), **Kas Masuk**, dan **Piutang Aktif** berbasis zona waktu **WIB**.
  * Fitur **Void** transaksi yang mengembalikan stok barang dan menyesuaikan ulang angka laporan secara konsisten tanpa menghapus riwayat transaksi.

---

## Arsitektur & Teknologi

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React, Vite, TypeScript, Tailwind CSS |
| **Backend API** | Node.js, Express, TypeScript (`tsx` untuk pengembangan) |
| **ORM & Database** | Prisma ORM, PostgreSQL 16 (`postgres:16-alpine`) |
| **Validasi & Keamanan** | Zod, `express-rate-limit`, RBAC middleware, *idempotency key* |
| **Infrastruktur Lokal** | Docker Compose (`server/docker-compose.yml`) |

### Modul Backend (`server/src/routes/`)
* **`auth.ts`** — setup awal Owner, login, manajemen sesi, dan *rate limiting*
* **`products.ts`** — pengelolaan data barang dan stok
* **`transactions.ts`** — proses *checkout*, validasi `clientTxId`, dan pembatalan (**Void**)
* **`debtors.ts`** — pengelolaan daftar kasbon dan pencatatan cicilan
* **`reports.ts`** — agregasi omzet, laba kotor riil, kas masuk, dan piutang berbasis WIB (`server/src/lib/wib.ts`)

---

## Struktur Direktori

```text
kasir-warung/
├── docs/                    # Dokumentasi audit & rancangan skema database
├── server/                  # Backend API (Express + Prisma + PostgreSQL)
│   ├── prisma/
│   │   ├── migrations/      # Riwayat migrasi skema PostgreSQL
│   │   └── schema.prisma    # Definisi model database
│   ├── src/
│   │   ├── lib/             # Utilitas error, HTTP, session, & perhitungan waktu WIB
│   │   ├── middleware/      # Middleware autentikasi & otorisasi RBAC
│   │   ├── routes/          # Endpoint auth, products, transactions, debtors, reports
│   │   ├── config.ts        # Konfigurasi environment server
│   │   ├── db.ts            # Inisialisasi Prisma Client
│   │   └── index.ts         # Entry point Express API
│   ├── .env.example
│   └── docker-compose.yml   # Konfigurasi container PostgreSQL (kasir-warung-db)
├── src/                     # Frontend SPA (React + Vite + TypeScript)
│   ├── context/             # AuthContext & StoreContext
│   ├── lib/                 # Client wrapper untuk komunikasi API
│   ├── pages/               # LoginPage, KasirPage, BarangPage, KasbonPage, LaporanPage
│   └── App.tsx
├── .env.example
├── index.html
├── tailwind.config.cjs
└── vite.config.ts
```

---

## Panduan Instalasi Lokal

### Prasyarat
* **Node.js** dan **npm**
* **Docker Desktop** (untuk menjalankan PostgreSQL via Docker Compose)

### 1. Clone Repositori
```bash
git clone [https://github.com/Rayhan141205/kasir-warung.git](https://github.com/Rayhan141205/kasir-warung.git)
cd kasir-warung
```

### 2. Siapkan File Environment
Salin kedua file template `.env.example` menjadi `.env`, lalu sesuaikan isinya dengan konfigurasi lokal Anda:

**PowerShell (Windows):**
```powershell
Copy-Item .env.example .env
Copy-Item server\.env.example server\.env
```

**macOS / Linux:**
```bash
cp .env.example .env
cp server/.env.example server/.env
```

### 3. Jalankan PostgreSQL dengan Docker Compose
```bash
cd server
docker compose up -d
```
Perintah ini menjalankan container `kasir-warung-db` (`postgres:16-alpine`) pada port `5432`.

### 4. Jalankan Migrasi Database & Backend API
Masih di dalam folder `server/`:
```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev
```
Backend API akan berjalan di `http://127.0.0.1:3001`.

### 5. Jalankan Frontend
Buka terminal baru pada folder root `kasir-warung/`:
```bash
npm install
npm run dev
```
Buka **`http://localhost:5173`** di browser. Pada penggunaan pertama kali dengan database kosong, halaman setup awal akan muncul untuk membuat akun **Owner** beserta *recovery code*-nya.

---

## Catatan Keamanan

* File `.env` asli dikecualikan dari Git melalui `.gitignore`; hanya `.env.example` dan `server/.env.example` yang disimpan di repositori.
* Dokumentasi dan tampilan demo disarankan menggunakan **data *dummy*** agar data transaksi nyata, nama pelanggan kasbon, maupun *recovery code* tidak pernah terpublikasi.

---

## Rencana Pengembangan

* Menyiapkan skema operasional *offline* satu klik (*production build* + *launcher*) untuk penggunaan langsung di perangkat warung.
* Menambahkan prosedur *backup* database PostgreSQL berkala.
* Melengkapi dokumentasi visual (screenshot/GIF demo dengan data *dummy*).
* Opsi *deployment* produksi dengan HTTPS dan `NODE_ENV=production` apabila diperlukan pemantauan jarak jauh.

---

## Catatan Operasional & Status Fitur
* **Skrip Operasional Lokal (`scripts/`):** `start-warung.bat` (launcher offline 1-klik), `backup-db.bat` (dump harian WIB + rotasi 20 file), dan `restore-db.bat` (mode `[1]` tes restore aman ke DB sementara & mode `[2]` restore aktif dengan konfirmasi `YA` + backup pengaman). Panduan lengkap ada di `docs/PANDUAN_OPERASIONAL.md`.
* **Status RBAC & Akun:** Backend API sudah mendukung penuh dua role (`owner` dan `kasir`). UI kelola akun kasir masuk rencana pengembangan; operasional awal warung keluarga menggunakan 1 akun `owner`.
* **Keamanan & Rencana Pengembangan:** *Recovery code* `owner` otomatis diganti dengan kode baru setiap kali dipakai. Audit log database dan pengaturan `TRUST_PROXY` (untuk deployment online di balik reverse proxy) masuk rencana pengembangan.

---

## Pengembang

**Muhammad Rayhan Pratama**
* GitHub: [@Rayhan141205](https://github.com/Rayhan141205)
* LinkedIn: [linkedin.com/in/raypratama](https://www.linkedin.com/in/raypratama)
