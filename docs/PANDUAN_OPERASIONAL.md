# Panduan Operasional Lokal — Kasir Warung

Aplikasi ini dijalankan secara **offline** di komputer/laptop warung menggunakan Docker (PostgreSQL) dan 1 akun **`owner`** untuk keluarga inti.

## 1. Menyalakan Aplikasi
1. Buka **Docker Desktop**, tunggu sampai statusnya **Running**.
2. Buka folder `C:\Projects\kasir-warung\scripts\`.
3. Klik dua kali **`start-warung.bat`**.
4. Tunggu sampai browser terbuka otomatis ke **`http://localhost:5173`**.
   * Jangan tutup jendela terminal **Backend** dan **Frontend** selama warung masih buka.
   * Untuk mematikan aplikasi setelah warung tutup, cukup tutup kedua jendela terminal tersebut.

## 2. Backup Database Harian
1. Pastikan Docker Desktop masih aktif.
2. Klik dua kali **`scripts\backup-db.bat`**.
3. File backup tersimpan otomatis di folder `backups/` dengan nama `kasir-warung-YYYY-MM-DD_HH-mm-ss.sql` (zona waktu WIB).
4. Skrip otomatis menyimpan **20 file backup terbaru** dan menghapus yang lebih lama.
5. **Wajib:** Salin file backup terbaru secara rutin (misalnya seminggu sekali) ke **flashdisk** atau **Google Drive** untuk jaga-jaga jika laptop bermasalah.

## 3. Tes & Restore Database
Jalankan **`scripts\restore-db.bat`**, pilih nomor file backup, lalu pilih mode:
* **Mode `[1]` — Tes Restore (Aman):** Memulihkan backup ke database uji sementara untuk memastikan file backup tidak rusak tanpa menyentuh data aktif. Database uji otomatis dihapus setelah selesai.
* **Mode `[2]` — Restore Aktif:** Mengganti seluruh data di database aktif dengan file backup terpilih. Tutup dulu jendela Backend & Frontend sebelum memilih mode ini. Skrip akan meminta konfirmasi ketik **`YA`** dan otomatis membuat cadangan pengaman (`pre-restore-*.sql`) sebelum menimpa data.

## 4. Catatan Akun & Keamanan
* Operasional harian warung keluarga memakai **1 akun `owner`** (cukup hati-hati saat menekan tombol ubah harga atau **Void**).
* Simpan **kode pemulihan (recovery code)** akun `owner` di tempat aman. Setiap kali dipakai untuk reset password, sistem otomatis membuat **kode pemulihan baru**.
* Jangan pernah menjalankan `prisma migrate reset` dan jangan membagikan file `.env`.
