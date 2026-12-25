@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Kasir Warung - Restore Database

for %%I in ("%~dp0..") do set "REPO_ROOT=%%~fI"
set "BACKUP_DIR=%REPO_ROOT%\backups"

echo ==========================================
echo  Kasir Warung - Restore Database
echo ==========================================
echo.

docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker Desktop belum berjalan.
    pause
    exit /b 1
)

set "DB_STATUS="
for /f "delims=" %%S in ('docker inspect -f "{{.State.Health.Status}}" kasir-warung-db 2^>nul') do set "DB_STATUS=%%S"
if /i not "%DB_STATUS%"=="healthy" (
    echo [ERROR] Container kasir-warung-db belum aktif/sehat. Status: %DB_STATUS%
    pause
    exit /b 1
)

if not exist "%BACKUP_DIR%" (
    echo [ERROR] Folder backups tidak ditemukan. Jalankan backup-db.bat terlebih dahulu.
    pause
    exit /b 1
)

echo Daftar file backup (terbaru di atas):
set /a FILE_COUNT=0
for /f "delims=" %%F in ('dir /b /o-n "%BACKUP_DIR%\kasir-warung-*.sql" 2^>nul') do (
    set /a FILE_COUNT+=1
    set "FILE_!FILE_COUNT!=%%F"
    echo   [!FILE_COUNT!] %%F
)

if %FILE_COUNT% EQU 0 (
    echo [ERROR] Tidak ada file kasir-warung-*.sql di folder backups.
    pause
    exit /b 1
)

echo.
set "CHOICE="
set /p "CHOICE=Pilih nomor file backup (0 untuk batal): "
if "%CHOICE%"=="0" goto cancelled
if "%CHOICE%"=="" goto invalid_choice

set "SELECTED_FILE="
for /L %%N in (1,1,%FILE_COUNT%) do (
    if "%%N"=="%CHOICE%" set "SELECTED_FILE=!FILE_%%N!"
)
if "!SELECTED_FILE!"=="" goto invalid_choice
set "SELECTED_PATH=%BACKUP_DIR%\!SELECTED_FILE!"

echo.
echo File terpilih: !SELECTED_FILE!
echo.
echo Pilih mode restore:
echo   [1] TES RESTORE ke database uji sementara (AMAN, tidak menyentuh data aktif)
echo   [2] RESTORE ke database AKTIF (menimpa data aktif)
echo   [0] Batal
set "MODE="
set /p "MODE=Pilihan [1/2/0]: "
if "%MODE%"=="1" goto restore_test
if "%MODE%"=="2" goto restore_active
goto cancelled

:restore_test
echo.
echo [1/3] Menyiapkan database uji sementara (kasir_warung_restore_test)...
echo DROP DATABASE IF EXISTS kasir_warung_restore_test; | docker exec -i kasir-warung-db sh -c "exec psql -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d postgres" >nul
if errorlevel 1 goto test_error
echo CREATE DATABASE kasir_warung_restore_test; | docker exec -i kasir-warung-db sh -c "exec psql -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d postgres" >nul
if errorlevel 1 goto test_error

echo [2/3] Menguji restore file backup ke database sementara...
docker exec -i kasir-warung-db sh -c "exec psql -v ON_ERROR_STOP=1 --single-transaction -U $POSTGRES_USER -d kasir_warung_restore_test" < "!SELECTED_PATH!" >nul
if errorlevel 1 (
    echo [ERROR] Tes restore GAGAL. File backup mungkin rusak atau tidak kompatibel.
    echo DROP DATABASE IF EXISTS kasir_warung_restore_test; | docker exec -i kasir-warung-db sh -c "exec psql -U $POSTGRES_USER -d postgres" >nul 2>&1
    pause
    exit /b 1
)

echo [3/3] Hasil verifikasi tabel ^& jumlah baris di database uji:
echo SELECT table_name, (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM %%I.%%I', table_schema, table_name), false, true, '')))[1]::text::int AS rows FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name; | docker exec -i kasir-warung-db sh -c "exec psql -U $POSTGRES_USER -d kasir_warung_restore_test"

echo DROP DATABASE IF EXISTS kasir_warung_restore_test; | docker exec -i kasir-warung-db sh -c "exec psql -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d postgres" >nul
echo.
echo [SUKSES] Tes restore valid. Database uji sementara sudah dibersihkan kembali.
pause
exit /b 0

:test_error
echo [ERROR] Gagal menyiapkan database uji sementara.
pause
exit /b 1

:restore_active
echo.
echo [PERINGATAN] Seluruh data di database AKTIF akan diganti dengan:
echo   !SELECTED_FILE!
echo Pastikan jendela Backend ^& Frontend Kasir Warung sudah ditutup terlebih dahulu.
echo.
set "CONFIRM="
set /p "CONFIRM=Ketik YA untuk melanjutkan: "
if /i not "%CONFIRM%"=="YA" goto cancelled

set "PS_CMD=[System.TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow,'SE Asia Standard Time').ToString('yyyy-MM-dd_HH-mm-ss')"
set "TIMESTAMP="
for /f "usebackq delims=" %%I in (`powershell -NoProfile -Command "!PS_CMD!"`) do set "TIMESTAMP=%%I"
if "%TIMESTAMP%"=="" (
    echo [ERROR] Gagal membuat timestamp untuk backup pengaman. Restore dibatalkan.
    pause
    exit /b 1
)

set "SAFETY_FILE=%BACKUP_DIR%\pre-restore-%TIMESTAMP%.sql"
echo.
echo [1/2] Membuat backup pengaman ke "!SAFETY_FILE!" ...
docker exec kasir-warung-db sh -c "exec pg_dump -U $POSTGRES_USER -d $POSTGRES_DB --clean --if-exists --no-owner --no-privileges" > "!SAFETY_FILE!"
if errorlevel 1 (
    echo [ERROR] Gagal membuat backup pengaman. Restore dibatalkan.
    if exist "!SAFETY_FILE!" del "!SAFETY_FILE!"
    pause
    exit /b 1
)
set "SAFETY_SIZE=0"
for %%A in ("!SAFETY_FILE!") do set "SAFETY_SIZE=%%~zA"
if !SAFETY_SIZE! LEQ 0 (
    echo [ERROR] Backup pengaman kosong, 0 byte. Restore dibatalkan.
    if exist "!SAFETY_FILE!" del "!SAFETY_FILE!"
    pause
    exit /b 1
)

echo [2/2] Memulihkan database AKTIF...
docker exec -i kasir-warung-db sh -c "exec psql -v ON_ERROR_STOP=1 --single-transaction -U $POSTGRES_USER -d $POSTGRES_DB" < "!SELECTED_PATH!"
if errorlevel 1 (
    echo [ERROR] Restore gagal dan transaksi di-rollback. Data lama tetap aman.
    echo Cadangan sebelum restore tersimpan di: !SAFETY_FILE!
    pause
    exit /b 1
)

echo.
echo [SUKSES] Restore selesai.
echo Cadangan sebelum restore disimpan di: !SAFETY_FILE!
echo Jalankan ulang start-warung.bat untuk menyalakan kembali aplikasi.
pause
exit /b 0

:invalid_choice
echo [ERROR] Pilihan tidak valid. Restore dibatalkan.
pause
exit /b 1

:cancelled
echo [BATAL] Restore dibatalkan. Tidak ada data yang diubah.
pause
exit /b 0
