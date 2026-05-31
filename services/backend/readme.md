# Backend Service — Koperasi RSB

Dokumen ini menjelaskan cara setup dan menjalankan backend API untuk developer baru.

## 1. Gambaran Sistem

```
services/backend/
├── contractABI/                  ← ABI smart contract
│   ├── ProjectManager.json
│   ├── DividenDistributor.json
│   └── ProjectToken.json
│
├── assets/
│   ├── statis/                   ← File statis (template dokumen proyeksi)
│   └── uploads/                  ← File upload user (foto KTP, bukti bayar, dll)
│
├── scripts/
│   └── setup-db.ps1              ← Setup database PostgreSQL (Windows)
│
├── src/
│   ├── config/                   ← Koneksi database, Redis, blockchain, env
│   ├── db/
│   │   ├── migrations/           ← File SQL migration
│   │   ├── seed/                 ← Data awal untuk development
│   │   └── schema.ts             ← Definisi semua tabel database
│   ├── middlewares/              ← Auth JWT, validasi input, upload file
│   ├── modules/                  ← Semua fitur (domain-driven structure)
│   │   ├── auth/                 ← Register, login, logout, OTP via WA
│   │   ├── user/                 ← CRUD user, upgrade PLATINUM
│   │   ├── wallet/               ← Integrasi ke Wallet Service (BRI SNAP BI)
│   │   ├── topup/                ← Simpanan wajib/pokok + topup saldo
│   │   ├── project/              ← CRUD project + integrasi blockchain
│   │   ├── project-category/     ← Kategori project investasi
│   │   ├── project-report/       ← Laporan keuangan per siklus
│   │   ├── project-wallet/       ← Kas internal project
│   │   ├── mutation/             ← Laporan mutasi bulanan + hitung dividen token
│   │   ├── token/                ← Beli token + klaim dividen
│   │   ├── transaction/          ← Riwayat transaksi on-chain
│   │   ├── agreement-letter/     ← Surat perjanjian on-chain
│   │   ├── history-*/            ← Riwayat status, kas, token
│   │   ├── chart-*/              ← Data chart profit & nilai token
│   │   ├── reporting/            ← Dashboard & statistik
│   │   ├── notification/         ← Activity log
│   │   ├── wilayah/              ← Data provinsi/kota/kecamatan (idn-area-data)
│   │   └── notification/baileys/ ← WhatsApp gateway (OTP & notifikasi)
│   ├── shared/                   ← JWT helper, OTP Redis, cache helper, response format
│   ├── swagger.ts                ← Dokumentasi API otomatis (OpenAPI 3.0)
│   └── main.ts                   ← Entry point
│
├── .env.example                  ← Template .env
├── drizzle.config.ts             ← Konfigurasi Drizzle ORM
└── package.json
```

**Stack:** Express.js · TypeScript · PostgreSQL · Drizzle ORM · Redis · Ethers.js · Baileys (WhatsApp)

---

## 2. Cara Kerja di Sistem Koperasi

### Pembagian tanggung jawab antar service

**Backend koperasi (service ini)** — menyimpan data bisnis koperasi:
data anggota, project investasi, simpanan wajib/pokok, kepemilikan token, laporan keuangan.

**Wallet Service** (BRI SNAP BI wrapper) — menyimpan data finansial bank:
saldo rekening, topup, penarikan, transfer. Backend koperasi memanggil wallet service via HTTP
setiap kali ada operasi yang melibatkan uang nyata.

**Blockchain Besu** — menyimpan data yang harus transparan dan tidak bisa diubah:
token kepemilikan, agreement/perjanjian, distribusi dividen.

```
Anggota
   │
   ▼
Backend Koperasi
   ├── Simpan data bisnis → PostgreSQL
   ├── Cache & OTP session → Redis
   ├── Operasi finansial → Wallet Service (BRI SNAP BI)
   └── Token & perjanjian → Blockchain Besu
```

### Peran Redis di backend ini

Redis dipakai untuk tiga hal:

**JWT blacklist** — saat logout, token di-blacklist di Redis sehingga tidak bisa dipakai
lagi meski belum expired. Lebih efisien daripada cek ke database setiap request.

**OTP session** — kode OTP disimpan dengan TTL 5 menit. Saat expired, Redis hapus
otomatis tanpa perlu cron job atau cleanup query ke database.

**Cache query berat** — dashboard stats, data wilayah, dan progress funding di-cache
di Redis sehingga tidak perlu query database setiap request.

### Alur registrasi anggota baru

```
1. User isi form register + upload foto KTP & foto diri
        │
        ▼
2. Backend simpan data user ke database (status: OTP TERKIRIM)
   Backend generate OTP → simpan ke Redis (TTL 5 menit)
   Backend kirim OTP ke nomor WA via Baileys
        │
        ▼
3. User input kode OTP yang diterima di WA
   Backend verifikasi OTP dari Redis
   Status user berubah → MENUNGGU KONFIRMASI
        │
        ▼
4. Admin review data & dokumen user
   Jika disetujui → status AKTIF
   Jika ditolak → status DITOLAK + notifikasi WA otomatis
```

### Alur project investasi

```
1. Anggota PLATINUM buat proposal project
        │
        ▼
2. Admin verifikasi → approve
   Backend kirim ke blockchain: ProjectManager.createProject()
   Token investasi dibuat on-chain
        │
        ▼
3. Pemilik project TTD kontrak perjanjian
   Backend kirim ke blockchain: ProjectManager.createAgreementLetter()
        │
        ▼
4. Admin buka pendanaan
   Anggota beli token dengan saldo (via Wallet Service)
   Setiap pembelian update ProjectWallet di database
        │
        ▼
5. Target terpenuhi → project berjalan
   Admin input laporan mutasi bulanan
   Backend hitung nilai token tiap investor
   Backend update chart token di blockchain
        │
        ▼
6. Admin bagi profit
   Backend distribusi via DividenDistributor contract
   Investor klaim dividen on-chain
```

---

## 3. Prasyarat

Pastikan semua sudah terinstall sebelum mulai:

```powershell
node --version    # >= 20
npm --version     # >= 10
psql --version    # PostgreSQL >= 15
redis-cli --version  # Redis >= 7
```

**Untuk Redis di Windows**, pilih salah satu:

- [Memurai](https://www.memurai.com/get-memurai) — Redis for Windows, install langsung jalan sebagai service
- WSL: `sudo service redis-server start`
- Docker: `docker run -d -p 6379:6379 redis:alpine`

---

## 4. Setup Awal

### 4.1 Install dependencies

```powershell
cd services/backend
npm install
```

### 4.2 Setup environment

```powershell
copy .env.example .env
```

Buka `.env` dan isi nilai yang perlu disesuaikan:

```env
# Database — sesuaikan dengan password PostgreSQL kamu
DB_PASSWORD=password_postgresql_kamu
DATABASE_URL=postgres://postgres:password_postgresql_kamu@localhost:5432/koperasi_rsb

# JWT — generate dengan perintah di bawah ini
JWT_SECRET=isi_dengan_hasil_perintah_di_bawah

# Blockchain — ambil dari .env di blockchain service
BESU_RPC_URL=http://localhost:8545
BLOCKCHAIN_PRIVATE_KEY=0xprivate_key_dari_besu
CONTRACT_PROJECT_MANAGER=0x...      ← dari output deploy blockchain
CONTRACT_DIVIDEN_DISTRIBUTOR=0x...  ← dari output deploy blockchain
```

Generate JWT secret:

```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

> **Redis dan Wallet Service** biarkan default dulu (`redis://localhost:6379` dan `http://localhost:3001`).
> Redis harus jalan, Wallet Service boleh belum ada — endpoint yang butuh wallet service akan return 502 tapi server tetap naik.

### 4.3 Copy ABI smart contract

Buat folder `contractABI/` di root backend, lalu copy 3 file dari hasil deploy blockchain:

```powershell
mkdir contractABI
```

Copy file berikut dari `services/blockchain/ignition/deployments/chain-1337/artifacts/`:

```
contractABI/
├── ProjectManager.json       ← dari DeployModule#ProjectManager.json (ambil field "abi" saja)
├── DividenDistributor.json   ← dari DeployModule#DividenDistributor.json (ambil field "abi" saja)
└── ProjectToken.json         ← dummy, sudah disediakan
```

### 4.4 Setup database

```powershell
# Jalankan script setup (drop database lama + buat baru)
.\scripts\setup-db.ps1

# Atau manual via psql:
# DROP DATABASE IF EXISTS koperasi_rsb;
# CREATE DATABASE koperasi_rsb;
```

Kemudian generate migration dari schema dan jalankan ke database:

```powershell
npm run generate    # buat file SQL dari schema.ts
npm run migrate     # eksekusi SQL ke database
```

Isi data awal untuk development:

```powershell
npm run seed
```

---

## 5. Menjalankan Server

### 5.1 Pastikan dependency service sudah jalan

```powershell
# Cek PostgreSQL
psql -U postgres -c "\l"

# Cek Redis
redis-cli ping     # harus reply: PONG

# Cek Besu (dari blockchain service)
# Pastikan minimal 3 dari 4 node sudah running
```

### 5.2 Jalankan server development

```powershell
npm run dev
```

### 5.3 Setup WhatsApp (sekali saja)

Buka browser ke `http://localhost:3000/api/v1/whatsapp/qr`, lalu scan QR yang muncul:

- Buka WhatsApp di HP → tiga titik → Linked Devices → Link a Device → scan

Setelah berhasil, session tersimpan di folder `auth_baileys/` — tidak perlu scan ulang selama folder ini ada.
Jangan hapus atau commit folder ini ke Git.

---

## 6. Cara Menjalankan Sehari-hari

```powershell
# 1. Pastikan PostgreSQL service running (biasanya otomatis di Windows)

# 2. Start Redis (jika pakai Memurai, sudah otomatis sebagai Windows service)
#    Jika pakai WSL:
#    wsl -e bash -c "sudo service redis-server start"

# 3. Start Besu (di WSL, terminal terpisah)
#    bash ~/blockchain/scripts/startall.sh

# 4. Jalankan backend
cd services/backend
npm run dev
```

---

## 7. Penjelasan Script

| Script                   | Kegunaan                                                                  |
| ------------------------ | ------------------------------------------------------------------------- |
| `npm run dev`            | Jalankan server development dengan hot-reload                             |
| `npm run build`          | Compile TypeScript ke JavaScript                                          |
| `npm run start`          | Jalankan server dari hasil build (production)                             |
| `npm run generate`       | Generate file SQL migration dari schema.ts (jalankan setelah ubah schema) |
| `npm run migrate`        | Eksekusi migration ke database                                            |
| `npm run seed`           | Reset dan isi ulang data development                                      |
| `.\scripts\setup-db.ps1` | Drop dan buat ulang database PostgreSQL                                   |

---

## 8. Testing API

### Swagger UI

Buka `http://localhost:3000/api/docs` di browser.

Klik **Authorize** di kanan atas, login via endpoint `/auth/login` dulu, lalu paste token JWT-nya.
Semua endpoint bisa dicoba langsung dari sini tanpa Postman.

### Postman

Import file `doc/api/koperasi-postman.json` ke Postman:

1. Postman → Import → pilih file tersebut
2. Buat Environment baru, tambahkan variable `base_url` dengan value `http://localhost:3000/api/v1`
3. Test endpoint **Login** dulu — token JWT otomatis tersimpan ke `{{token}}`

---

## 9. Troubleshooting

### `ECONNREFUSED 6379` saat server start

Redis tidak berjalan.

```powershell
# Cek status Redis
redis-cli ping

# Start Redis (Memurai)
Start-Service Memurai

# Start Redis (WSL)
wsl -e bash -c "sudo service redis-server start"
```

### `ABI file not found: contractABI/ProjectManager.json`

Folder `contractABI/` belum ada atau file belum di-copy.
Ikuti langkah 4.3 di atas.

### `password authentication failed for user "postgres"`

Password di `.env` tidak sesuai dengan instalasi PostgreSQL.
Coba connect manual dulu: `psql -U postgres -W` lalu masukkan password yang benar.
Setelah berhasil, update `DB_PASSWORD` dan `DATABASE_URL` di `.env`.

### `Cannot drop table wallet because other objects depend on it`

Ada sisa migration lama dari versi sebelumnya. Hapus semua migration dan generate ulang:

```powershell
Remove-Item src\db\migrations\* -Recurse -Force
npm run generate
npm run migrate
```

### `Do not know how to serialize a BigInt`

Response dari endpoint mengandung nilai BigInt yang tidak bisa di-serialize JSON biasa.
Tambahkan BigInt replacer di `src/main.ts` sebelum `app.use(express.json())`:

```typescript
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};
```

### QR WhatsApp tidak muncul di terminal

Versi Baileys yang dipakai tidak lagi print QR ke terminal.
Gunakan endpoint khusus: buka `http://localhost:3000/api/v1/whatsapp/qr` di browser.
QR akan tampil sebagai gambar dan auto-refresh setiap 5 detik.

### Block Besu tidak bertambah

IBFT2 membutuhkan minimal 3 dari 4 validator online. Cek status node:

```bash
# Di WSL
bash ~/blockchain/scripts/statusall.sh
```

Jika ada node yang mati, jalankan ulang dengan `startall.sh`.
