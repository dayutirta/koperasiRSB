# setup-db.ps1
# Jalankan dari root backend: .\scripts\setup-db.ps1
# Pastikan PostgreSQL sudah terinstall dan psql ada di PATH

param(
    [string]$PgUser = "postgres",
    [string]$PgPassword = "123",
    [string]$PgHost = "localhost",
    [string]$PgPort = "5432",
    [string]$DbName = "koperasi_rsb"
)

$env:PGPASSWORD = $PgPassword

Write-Host "======================================" -ForegroundColor Cyan
Write-Host " Setup Database Koperasi RSB" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan

# 1. Cek koneksi PostgreSQL
Write-Host "`n[1] Cek koneksi PostgreSQL..." -ForegroundColor Yellow
$testConn = psql -h $PgHost -p $PgPort -U $PgUser -c "\l" 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Gagal konek ke PostgreSQL!" -ForegroundColor Red
    Write-Host "   Pastikan PostgreSQL sudah running dan kredensial benar." -ForegroundColor Red
    Write-Host "   User: $PgUser | Host: $PgHost | Port: $PgPort" -ForegroundColor Red
    exit 1
}
Write-Host "✅ PostgreSQL terhubung" -ForegroundColor Green

# 2. Drop database jika sudah ada (fresh setup)
Write-Host "`n[2] Drop database lama (jika ada)..." -ForegroundColor Yellow
psql -h $PgHost -p $PgPort -U $PgUser -c "DROP DATABASE IF EXISTS $DbName;" 2>&1 | Out-Null
Write-Host "✅ Database lama dihapus (jika ada)" -ForegroundColor Green

# 3. Buat database baru
Write-Host "`n[3] Membuat database '$DbName'..." -ForegroundColor Yellow
psql -h $PgHost -p $PgPort -U $PgUser -c "CREATE DATABASE $DbName;" 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Gagal membuat database!" -ForegroundColor Red
    exit 1
}
Write-Host "✅ Database '$DbName' berhasil dibuat" -ForegroundColor Green

# 4. Aktifkan ekstensi UUID
Write-Host "`n[4] Aktifkan ekstensi UUID..." -ForegroundColor Yellow
psql -h $PgHost -p $PgPort -U $PgUser -d $DbName -c 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";' 2>&1
Write-Host "✅ Ekstensi UUID aktif" -ForegroundColor Green

Write-Host "`n======================================" -ForegroundColor Cyan
Write-Host " Database siap! Lanjut jalankan:" -ForegroundColor Green
Write-Host " npm run generate" -ForegroundColor White
Write-Host " npm run migrate" -ForegroundColor White
Write-Host " npm run seed" -ForegroundColor White
Write-Host "======================================" -ForegroundColor Cyan
