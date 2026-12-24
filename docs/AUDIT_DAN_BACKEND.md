# Audit dan Rencana Backend — Kasir Warung

## 1. Checklist Audit Fungsional & Edge Case
- **Login & Setup Awal:** First-time Owner setup saat tabel `users` kosong; pastikan endpoint setup terkunci permanen setelah Owner pertama dibuat (uji dua request setup bersamaan); username unik *case-insensitive* (`Admin` vs `admin`); akun `is_active = false` ditolak login.
- **Kasir:** Checkout bersamaan oleh dua kasir untuk barang yang sama (uji locking stok di DB); stok tidak boleh minus; klik tombol Bayar dua kali cepat (cegah duplikat via `client_tx_id`); qty nol/negatif ditolak; perubahan harga barang di tab lain sebelum checkout disinkronkan ulang di server.
- **Barang:** Edit/hapus barang yang sudah pernah terjual harus memakai *soft delete* (`is_active = false`); peringatan jika `harga_jual < harga_modal`; barang habis (`stok = 0`) ditolak baik di UI maupun server; kategori kosong diarahkan ke default `'Lain-lain'`.
- **Kasbon:** Cicilan melebihi `sisa` ditolak; pelunasan tepat membuat `status = 'Lunas'` dan `sisa = 0`; pelanggan dengan hutang aktif tidak bisa dinonaktifkan/dihapus sembarangan; cegah duplikat typo nama lewat autocomplete + kolom `catatan` (mis. RT/alamat); tanggal ditampilkan dalam WIB (`Asia/Jakarta`).
- **Laporan:** Filter Harian/Mingguan/Bulanan mengacu pada batas hari `Asia/Jakarta` (00:00–23:59 WIB); untung dihitung dari `(harga_jual_snapshot - harga_modal_snapshot) × qty`, bukan flat 20%; bedakan metrik **Omzet** (penjualan) dan **Kas Masuk** (Tunai + QRIS + cicilan Kasbon); status transaksi `void` tidak dihitung ke omzet.

## 2. Checklist Audit Keamanan Dasar (Pre-Launch)
- **Autentikasi & Sesi:** Hash password memakai **Argon2** atau **bcrypt** di server; sesi menggunakan cookie **`HttpOnly`, `Secure`, `SameSite=Lax`** (bukan token di `localStorage`).
- **Penguncian Setup & Recovery Tanpa Email:** Endpoint setup Owner menggunakan transaksi atomik (`pg_advisory_xact_lock`) agar tidak bisa dieksploitasi ulang; *recovery code* Owner disimpan dalam bentuk **hash** dan sekali pakai; reset password kasir hanya bisa dilakukan oleh role `owner`.
- **RBAC:** Role `owner` (akses penuh: barang, harga modal, laporan laba, kelola kasir, void transaksi) vs `kasir` (kasir checkout, lihat stok, catat cicilan kasbon). Semua proteksi wajib dicek di server, bukan hanya menyembunyikan menu UI.
- **Validasi Server & Anti-Manipulasi:** Harga jual, harga modal, subtotal, dan total transaksi selalu dihitung ulang dari database di server (abaikan nominal harga dari payload klien); parameterized query / Prisma ORM untuk cegah SQL injection; sanitasi/escaping output UI untuk cegah XSS.
- **Konfigurasi & Operasional:** Wajib **HTTPS** di produksi; file `.env` tidak pernah masuk Git; **rate limiting login** (mis. 5–10 percobaan gagal per IP/username dengan lockout sementara 5–15 menit); audit log untuk aksi sensitif (ubah harga, void, reset password, hapus data); backup otomatis PostgreSQL harian + tes restore.

## 3. Skema Database Relasional (PostgreSQL)

```sql
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  recovery_code_hash VARCHAR(255),
  role VARCHAR(10) NOT NULL CHECK (role IN ('owner', 'kasir')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  email VARCHAR(100) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE products (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'Lain-lain',
  harga_jual BIGINT NOT NULL CHECK (harga_jual > 0),
  harga_modal BIGINT NOT NULL CHECK (harga_modal >= 0),
  stok INTEGER NOT NULL DEFAULT 0 CHECK (stok >= 0),
  satuan VARCHAR(20) NOT NULL DEFAULT 'pcs',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE debtors (
  id BIGSERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  catatan VARCHAR(150),
  total_hutang BIGINT NOT NULL DEFAULT 0 CHECK (total_hutang >= 0),
  total_cicilan BIGINT NOT NULL DEFAULT 0 CHECK (total_cicilan >= 0),
  sisa BIGINT NOT NULL DEFAULT 0 CHECK (sisa >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'Belum Lunas' CHECK (status IN ('Belum Lunas', 'Lunas')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_debtors_balance CHECK (total_cicilan <= total_hutang AND sisa = total_hutang - total_cicilan)
);

CREATE TABLE transactions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  debtor_id BIGINT REFERENCES debtors(id) ON DELETE RESTRICT,
  client_tx_id VARCHAR(64) UNIQUE,
  tanggal TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metode VARCHAR(20) NOT NULL CHECK (metode IN ('Tunai', 'QRIS', 'Kasbon')),
  total BIGINT NOT NULL CHECK (total > 0),
  uang_bayar BIGINT CHECK (uang_bayar IS NULL OR uang_bayar >= 0),
  kembalian BIGINT CHECK (kembalian IS NULL OR kembalian >= 0),
  status VARCHAR(15) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'void')),
  CONSTRAINT chk_kasbon_debtor CHECK (
    (metode = 'Kasbon' AND debtor_id IS NOT NULL) OR
    (metode <> 'Kasbon' AND debtor_id IS NULL)
  ),
  CONSTRAINT chk_tunai_bayar CHECK (
    metode <> 'Tunai' OR
    (uang_bayar IS NOT NULL AND uang_bayar >= total AND kembalian = uang_bayar - total)
  )
);

CREATE TABLE transaction_items (
  id BIGSERIAL PRIMARY KEY,
  transaction_id BIGINT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  product_name_snapshot VARCHAR(100) NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  harga_jual_snapshot BIGINT NOT NULL CHECK (harga_jual_snapshot > 0),
  harga_modal_snapshot BIGINT NOT NULL CHECK (harga_modal_snapshot >= 0),
  subtotal BIGINT NOT NULL CHECK (subtotal = qty::BIGINT * harga_jual_snapshot)
);

CREATE TABLE debt_payments (
  id BIGSERIAL PRIMARY KEY,
  debtor_id BIGINT NOT NULL REFERENCES debtors(id) ON DELETE RESTRICT,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  jumlah_cicilan BIGINT NOT NULL CHECK (jumlah_cicilan > 0),
  sisa_setelah_cicilan BIGINT NOT NULL CHECK (sisa_setelah_cicilan >= 0),
  metode_pembayaran VARCHAR(20) NOT NULL DEFAULT 'Tunai' CHECK (metode_pembayaran IN ('Tunai', 'QRIS')),
  tanggal_cicilan TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  catatan VARCHAR(150)
);

CREATE UNIQUE INDEX idx_users_username_lower ON users (LOWER(username));
CREATE UNIQUE INDEX idx_debtors_nama_catatan ON debtors (LOWER(nama), COALESCE(LOWER(catatan), '')) WHERE is_active = TRUE;
CREATE INDEX idx_products_category_active ON products (category, is_active);
CREATE INDEX idx_transactions_tanggal ON transactions (tanggal DESC);
CREATE INDEX idx_transactions_user_id ON transactions (user_id);
CREATE INDEX idx_transactions_debtor_id ON transactions (debtor_id) WHERE debtor_id IS NOT NULL;
CREATE INDEX idx_transaction_items_transaction_id ON transaction_items (transaction_id);
CREATE INDEX idx_transaction_items_product_id ON transaction_items (product_id);
CREATE INDEX idx_debt_payments_debtor_tanggal ON debt_payments (debtor_id, tanggal_cicilan DESC);
CREATE INDEX idx_debt_payments_user_id ON debt_payments (user_id);
```

## 4. Strategi Migrasi Bertahap dari localStorage ke Backend
**Pilihan Stack:** **Node.js + PostgreSQL (Prisma)**. Jauh lebih bersih dan langsung cocok untuk login `username + password` tanpa trik *email dummy* (`@warung.local`) yang dibutuhkan alur bawaan Supabase Auth, serta transaksi atomik checkout stok/kasbon lebih mudah dikontrol penuh di server.

**Urutan Migrasi:**
1. **Siapkan server & database:** Setup Express/Fastify + Prisma dengan skema PostgreSQL di atas; gunakan Vite proxy hanya untuk `npm run dev` dan `VITE_API_URL` / reverse proxy saat produksi.
2. **Auth & First-Time Setup (`/login`):** Hubungkan setup Owner pertama + login username/password (cookie `HttpOnly`); kunci route frontend & API sesuai role (`owner`/`kasir`).
3. **Migrasi Data Awal (sekali jalan):** Ekspor JSON `products`, `debtors`, dan `transactions` dari `localStorage`, lalu masukkan lewat skrip seed/import ke PostgreSQL (tidak ada user lama di `localStorage`).
4. **Sambungkan `StoreContext` per modul:** `Barang` (`products`) → `Kasir` (checkout atomik `transactions` + `transaction_items` + potong stok + catat hutang jika `Kasbon`) → `Kasbon` (`debtors` + `debt_payments`) → `Laporan` (query agregat berbasis zona `Asia/Jakarta`).
5. **Cutover Bersih (tanpa fallback diam-diam):** Matikan penulisan ke `localStorage` supaya tidak terjadi *split-brain* data; bila server mati tampilkan error koneksi dan tombol coba lagi; simpan backup DB harian sebagai jalur rollback.

## 5. Polish Frontend Prioritas Sebelum Go-Live
*(Catatan: target ketuk `44px`, highlight stok `<= 5`, dan error inline non-`alert()` di `KasirPage` sudah terpasang.)*
1. **Filter tanggal WIB asli di Laporan:** Pakai zona eksplisit `Asia/Jakarta` agar transaksi menjelang tengah malam tidak salah hari.
2. **Hitung untung riil & pisahkan Omzet vs Kas Masuk:** Ganti rumus flat 20% menjadi `(hargaJual - hargaModal) × qty` dan bedakan penjualan Kasbon dari uang tunai/QRIS yang benar-benar diterima.
3. **Badge pembeda metode pembayaran:** Beri warna kontras lembut untuk `Tunai`, `QRIS`, dan `Kasbon` di tabel Laporan.
4. **Modal konfirmasi kustom & toast notifikasi:** Ganti `window.confirm()` saat batal pesanan/hapus barang dengan modal seragam bertema *Warm Cream*, plus komponen toast untuk status sukses/gagal.
5. **Format Rupiah otomatis di input angka & cek `hargaJual < hargaModal`:** Tampilkan pemisah ribuan saat mengetik harga/uang bayar dan peringatan ringan jika harga jual di bawah modal.