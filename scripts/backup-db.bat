@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Kasir Warung - Backup Database

for %%I in ("%~dp0..") do set "REPO_ROOT=%%~fI"
set "BACKUP_DIR=%REPO_ROOT%\backups"
set "KEEP_COUNT=20"

echo ==========================================
echo  Kasir Warung - Backup Database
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
    echo Jalankan start-warung.bat atau "docker compose up -d" di folder server terlebih dahulu.
    pause
    exit /b 1
)

if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

set "PS_CMD=[System.TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow,'SE Asia Standard Time').ToString('yyyy-MM-dd_HH-mm-ss')"
set "TIMESTAMP="
for /f "usebackq delims=" %%I in (`powershell -NoProfile -Command "!PS_CMD!"`) do set "TIMESTAMP=%%I"
if "%TIMESTAMP%"=="" (
    echo [ERROR] Gagal membuat timestamp WIB.
    pause
    exit /b 1
)

set "BACKUP_FILE=%BACKUP_DIR%\kasir-warung-%TIMESTAMP%.sql"
set "TEMP_FILE=%BACKUP_FILE%.tmp"

echo [1/3] Membuat dump PostgreSQL ke "%BACKUP_FILE%" ...
docker exec kasir-warung-db sh -c "exec pg_dump -U $POSTGRES_USER -d $POSTGRES_DB --clean --if-exists --no-owner --no-privileges" > "%TEMP_FILE%"
if errorlevel 1 (
    echo [ERROR] pg_dump gagal. Backup dibatalkan dan file lama tidak disentuh.
    if exist "%TEMP_FILE%" del "%TEMP_FILE%"
    pause
    exit /b 1
)

set "FILE_SIZE=0"
for %%A in ("%TEMP_FILE%") do set "FILE_SIZE=%%~zA"
if !FILE_SIZE! LEQ 0 (
    echo [ERROR] Hasil backup kosong, 0 byte. Backup dibatalkan dan file lama tidak disentuh.
    if exist "%TEMP_FILE%" del "%TEMP_FILE%"
    pause
    exit /b 1
)

move /y "%TEMP_FILE%" "%BACKUP_FILE%" >nul
if errorlevel 1 (
    echo [ERROR] Gagal memindahkan file backup sementara.
    pause
    exit /b 1
)

echo [2/3] Backup sukses. Ukuran file: %FILE_SIZE% byte.

echo [3/3] Merotasi backup lama (menyisakan %KEEP_COUNT% file terbaru)...
set /a COUNT=0
for /f "delims=" %%F in ('dir /b /o-n "%BACKUP_DIR%\kasir-warung-*.sql" 2^>nul') do (
    set /a COUNT+=1
    if !COUNT! GTR %KEEP_COUNT% (
        del "%BACKUP_DIR%\%%F"
        echo   - Menghapus lama: %%F
    )
)

echo.
echo Selesai. File tersimpan di:
echo   %BACKUP_FILE%
echo.
echo Tips: Salin file backup terbaru ke flashdisk atau Google Drive secara rutin.
pause
exit /b 0
