@echo off
setlocal EnableExtensions
title Kasir Warung - Offline Launcher

for %%I in ("%~dp0..") do set "REPO_ROOT=%%~fI"

echo ==========================================
echo  Kasir Warung - Launcher Offline Warung
echo ==========================================
echo.

echo [1/6] Memeriksa Docker Desktop...
docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker Desktop belum berjalan atau belum terpasang.
    echo Buka Docker Desktop, tunggu sampai statusnya Running, lalu jalankan ulang skrip ini.
    pause
    exit /b 1
)
echo Docker Desktop aktif.

echo.
echo [2/6] Menjalankan database PostgreSQL (docker compose up -d)...
pushd "%REPO_ROOT%\server"
if errorlevel 1 (
    echo [ERROR] Folder server tidak ditemukan di "%REPO_ROOT%\server".
    pause
    exit /b 1
)
docker compose up -d
if errorlevel 1 (
    echo [ERROR] Gagal menjalankan docker compose.
    echo Cek log dengan: cd /d "%REPO_ROOT%\server" ^&^& docker compose logs db
    popd
    pause
    exit /b 1
)
popd

echo.
echo [3/6] Menunggu PostgreSQL siap (healthcheck)...
set /a TRIES=0
:wait_db
set "DB_STATUS="
for /f "delims=" %%S in ('docker inspect -f "{{.State.Health.Status}}" kasir-warung-db 2^>nul') do set "DB_STATUS=%%S"
if /i "%DB_STATUS%"=="healthy" goto db_ready
set /a TRIES+=1
if %TRIES% GEQ 30 (
    echo [ERROR] PostgreSQL belum siap dalam 60 detik. Status: %DB_STATUS%
    echo Cek log dengan: cd /d "%REPO_ROOT%\server" ^&^& docker compose logs db
    pause
    exit /b 1
)
timeout /t 2 /nobreak >nul
goto wait_db
:db_ready
echo PostgreSQL siap (healthy).

echo.
echo [4/6] Menjalankan migrasi database (prisma migrate deploy)...
if not exist "%REPO_ROOT%\server\node_modules" (
    echo [ERROR] Folder server\node_modules belum ada. Jalankan "npm install" di folder server terlebih dahulu.
    pause
    exit /b 1
)
if not exist "%REPO_ROOT%\node_modules" (
    echo [ERROR] Folder node_modules di root belum ada. Jalankan "npm install" di root project terlebih dahulu.
    pause
    exit /b 1
)
pushd "%REPO_ROOT%\server"
call npx prisma migrate deploy
if errorlevel 1 (
    echo [ERROR] prisma migrate deploy gagal.
    echo Cek status migrasi: cd /d "%REPO_ROOT%\server" ^&^& npx prisma migrate status
    popd
    pause
    exit /b 1
)
popd

echo.
echo [5/6] Membangun backend dan frontend produksi...
pushd "%REPO_ROOT%\server"
call npm run build
if errorlevel 1 (
    echo [ERROR] Gagal build backend.
    popd
    pause
    exit /b 1
)
popd

pushd "%REPO_ROOT%"
call npm run build
if errorlevel 1 (
    echo [ERROR] Gagal build frontend.
    popd
    pause
    exit /b 1
)
popd

echo.
echo [6/6] Menjalankan server backend ^& frontend...
curl.exe -fsS --max-time 2 http://127.0.0.1:3001/api/health >nul 2>&1
if errorlevel 1 (
    start "Kasir Warung - Backend (JANGAN TUTUP)" /d "%REPO_ROOT%\server" cmd /k "npm run start"
    echo Menunggu backend siap di http://127.0.0.1:3001 ...
    set /a API_TRIES=0
    call :wait_api
    if errorlevel 1 (
        echo [ERROR] Backend belum merespons di /api/health. Cek jendela "Kasir Warung - Backend".
        pause
        exit /b 1
    )
) else (
    echo Backend sudah berjalan di http://127.0.0.1:3001.
)

curl.exe -fsS --max-time 2 http://localhost:5173 >nul 2>&1
if errorlevel 1 (
    start "Kasir Warung - Frontend (JANGAN TUTUP)" /d "%REPO_ROOT%" cmd /k "npx vite preview --host localhost --port 5173 --strictPort"
    echo Menunggu frontend siap di http://localhost:5173 ...
    set /a FE_TRIES=0
    call :wait_fe
    if errorlevel 1 (
        echo [ERROR] Frontend belum merespons di http://localhost:5173. Cek jendela "Kasir Warung - Frontend".
        pause
        exit /b 1
    )
) else (
    echo Frontend sudah berjalan di http://localhost:5173.
)

echo.
echo Membuka browser ke http://localhost:5173 ...
start "" "http://localhost:5173"
echo.
echo ==========================================
echo  Kasir Warung siap digunakan!
echo  Jangan tutup jendela Backend ^& Frontend selama warung buka.
echo  Untuk berhenti, tutup kedua jendela server tersebut.
echo ==========================================
timeout /t 5 >nul
exit /b 0

:wait_api
curl.exe -fsS --max-time 2 http://127.0.0.1:3001/api/health >nul 2>&1
if not errorlevel 1 exit /b 0
set /a API_TRIES+=1
if %API_TRIES% GEQ 20 exit /b 1
timeout /t 1 /nobreak >nul
goto wait_api

:wait_fe
curl.exe -fsS --max-time 2 http://localhost:5173 >nul 2>&1
if not errorlevel 1 exit /b 0
set /a FE_TRIES+=1
if %FE_TRIES% GEQ 20 exit /b 1
timeout /t 1 /nobreak >nul
goto wait_fe
