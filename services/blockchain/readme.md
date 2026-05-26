# Blockchain Service — Koperasi RSB

Dokumentasi setup lengkap untuk menjalankan private blockchain (Besu) dan
men-deploy smart contract koperasi dari nol.

---

## Daftar Isi

1. [Gambaran Arsitektur](#1-gambaran-arsitektur)
2. [Prasyarat](#2-prasyarat)
3. [Setup Besu (Private Blockchain)](#3-setup-besu-private-blockchain)
4. [Setup Smart Contract](#4-setup-smart-contract)
5. [Deploy Smart Contract](#5-deploy-smart-contract)
6. [Cara Menjalankan Sehari-hari](#6-cara-menjalankan-sehari-hari)
7. [Troubleshooting](#7-troubleshooting)

---

## 1. Gambaran Arsitektur

```
services/blockchain/
├── contracts/                  ← Source smart contract (Solidity)
│   ├── ProjectToken.sol        ← Token ERC20 per proyek
│   ├── ProjectManager.sol      ← Manajemen proyek & agreement
│   └── DividenDistributor.sol  ← Distribusi profit & dividen
├── besu/                       ← Konfigurasi private blockchain
│   ├── config/
│   │   ├── genesis.json        ← Konfigurasi chain (chainId 1337, IBFT2)
│   │   └── keys/               ← Key validator node (TIDAK di-commit)
│   ├── data/                   ← Data blockchain (TIDAK di-commit)
│   ├── logs/                   ← Log node (TIDAK di-commit)
│   └── scripts/
│       ├── start-all.sh        ← Jalankan semua 4 node sekaligus
│       ├── stop-all.sh         ← Stop semua node
│       └── node[1-4]runner.sh  ← Script per node
├── ignition/modules/Deploy.ts  ← Script deploy contract
├── hardhat.config.ts
├── .env.example
└── tsconfig.json
```

**Network:** Hyperledger Besu, IBFT2 (4 validator node), Chain ID 1337

**Smart Contract:** 3 contract — deploy sekali, dipakai semua proyek.
`ProjectToken` di-deploy dinamis oleh `ProjectManager` tiap proyek baru.

---

## 2. Prasyarat

Semua perintah dijalankan di **WSL (Ubuntu)** kecuali disebutkan lain.

### 2.1 Cek apakah sudah terinstall

```bash
# Java — wajib untuk Besu
java -version
# Harus: openjdk 21 atau lebih baru

# Besu
besu --version
# Harus: besu/v25.x.x atau lebih baru

# Node.js — untuk Hardhat
node --version
# Harus: v18 atau lebih baru

# npm
npm --version
```

### 2.2 Install Java 21 (jika belum ada)

```bash
sudo apt update
sudo apt install -y openjdk-21-jdk
java -version  # verifikasi
```

### 2.3 Install Besu (jika belum ada)

```bash
# Download Besu terbaru
BESU_VERSION="25.7.0"
wget https://github.com/hyperledger/besu/releases/download/${BESU_VERSION}/besu-${BESU_VERSION}.tar.gz

# Extract
tar -xzf besu-${BESU_VERSION}.tar.gz

# Pindah ke /opt dan buat symlink
sudo mv besu-${BESU_VERSION} /opt/besu
sudo ln -s /opt/besu/bin/besu /usr/local/bin/besu

# Verifikasi
besu --version
```

### 2.4 Install Node.js 18+ (jika belum ada)

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node --version  # verifikasi
```

---

## 3. Setup Besu (Private Blockchain)

### 3.1 Copy key validator dari folder lama

> Jika kamu adalah developer yang baru bergabung, minta file key dari
> anggota tim yang sudah punya. Key ini ada di `~/koperasi/config/keys/`
> di mesin yang sudah setup sebelumnya.

```bash
# Dari root project
cd services/blockchain/besu

# Buat folder keys
mkdir -p config/keys

# Copy dari folder lama (jika ada di mesin yang sama)
cp -r ~/koperasi/config/keys/* config/keys/

# Verifikasi — harus ada 4 folder address
ls config/keys/
# Output: 4 folder dengan nama alamat 0x...
```

### 3.2 Copy data node dari folder lama (opsional tapi direkomendasikan)

Kalau mau lanjut dari chain yang sudah ada (tidak reset dari blok 0):

```bash
cp -r ~/koperasi/data/* besu/data/
```

Kalau mau mulai dari nol (chain bersih):

```bash
# Biarkan folder data/ kosong
# Besu akan inisialisasi sendiri dari genesis.json
mkdir -p besu/data/node1 besu/data/node2 besu/data/node3 besu/data/node4
```

### 3.3 Jalankan network

```bash
cd services/blockchain/besu

# Beri permission execute
chmod +x scripts/*.sh

# Jalankan semua 4 node
bash scripts/start-all.sh
```

Output yang diharapkan:

```
🚀 Starting Besu network (4 nodes)...
  ✅ Node 1 started (PID: 12345) — RPC: http://127.0.0.1:8545
  ✅ Node 2 started (PID: 12346) — RPC: http://127.0.0.1:8546
  ✅ Node 3 started (PID: 12347) — RPC: http://127.0.0.1:8547
  ✅ Node 4 started (PID: 12348) — RPC: http://127.0.0.1:8548
📡 Network ready. Menunggu sinkronisasi (~5 detik)...
🔍 Cek status network:
  Block terkini: 142
```

### 3.4 Verifikasi network berjalan

```bash
# Cek block number terkini
curl -s -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# Cek validator aktif
curl -s -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"ibft_getValidatorsByBlockNumber","params":["latest"],"id":1}'
```

---

## 4. Setup Smart Contract

### 4.1 Install dependencies

```bash
# Dari folder services/blockchain/
cd services/blockchain
npm install
```

### 4.2 Setup environment

```bash
# Copy template
cp .env.example .env
```

Edit `.env` dan isi nilai berikut:

```env
# Generate private key baru yang aman:
# node -e "const crypto=require('crypto'); console.log(crypto.randomBytes(32).toString('hex'));"
DEPLOYER_PRIVATE_KEY=isi_private_key_tanpa_prefix_0x

# Untuk development lokal pakai Besu yang sudah jalan
BESU_URL=http://127.0.0.1:8545
CHAIN_ID=1337

# Kosongkan dulu, diisi setelah deploy
PROJECT_MANAGER_ADDRESS=
DIVIDEN_DISTRIBUTOR_ADDRESS=
```

> ⚠️ **Penting:** Pastikan address dari DEPLOYER_PRIVATE_KEY punya balance
> di `genesis.json`. Cek di `besu/config/genesis.json` bagian `alloc`.
> Kalau address baru tidak ada di alloc, tambahkan dulu sebelum init chain.

### 4.3 Compile contract

```bash
npm run compile
```

Output yang diharapkan:

```
Compiled 10 Solidity files successfully (evm target: paris).
Successfully generated 36 typings!
```

---

## 5. Deploy Smart Contract

### 5.1 Pastikan Besu sudah jalan

```bash
curl -s -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
# Harus return block number, bukan error
```

### 5.2 Deploy ke Besu

```bash
npm run deploy:besu
```

Output yang diharapkan:

```
Hardhat Ignition 🚀

Deploying [ DeployModule ]

Batch #1
  Executed DeployModule#ProjectManager
  Executed DeployModule#DividenDistributor

[ DeployModule ] successfully deployed 🚀

Deployed Addresses
DeployModule#ProjectManager     - 0xABC...
DeployModule#DividenDistributor - 0xDEF...
```

### 5.3 Simpan address ke .env

Copy address dari output deploy ke `.env`:

```env
PROJECT_MANAGER_ADDRESS=0xABC...
DIVIDEN_DISTRIBUTOR_ADDRESS=0xDEF...
```

Lalu update juga `.env` di `services/backend/` dengan address yang sama.

---

## 6. Cara Menjalankan Sehari-hari

```bash
# 1. Start blockchain (di WSL)
cd services/blockchain/besu
bash scripts/start-all.sh

# 2. Verifikasi network jalan
curl -s -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# 3. Jalankan backend (terminal terpisah)
cd services/backend
npm run dev

# 4. Saat selesai — stop blockchain
cd services/blockchain/besu
bash scripts/stop-all.sh
```

---

## 7. Troubleshooting

### Error: Port 8545 already in use

```bash
# Cek proses yang pakai port
lsof -i :8545

# Kill proses Besu lama
pkill -f besu

# Atau stop via script
bash scripts/stop-all.sh
```

### Error: Node tidak sinkron / block tidak bertambah

Butuh minimal 3 dari 4 validator online untuk IBFT2 bisa produksi blok.
Pastikan `start-all.sh` menjalankan semua 4 node.

```bash
# Cek log node 1
tail -f besu/logs/node1.log
```

### Error: DEPLOYER_PRIVATE_KEY tidak ada balance

Address deployer harus ada di `genesis.json` bagian `alloc`. Kalau pakai
address baru, tambahkan ke genesis sebelum init ulang chain:

```json
"alloc": {
  "0xAlamatBaruKamu": {
    "balance": "0x3635C9ADC5DEA00000"
  }
}
```

Lalu hapus data node dan init ulang:

```bash
rm -rf besu/data/node*/
bash scripts/start-all.sh
```

### Deploy gagal: insufficient funds

Sama dengan di atas — address deployer tidak punya ETH di chain.

### Compile error: Wrong Ownable constructor

Pastikan `@openzeppelin/contracts` versi 4.x terinstall, bukan v5:

```bash
npm list @openzeppelin/contracts
# Harus: @openzeppelin/contracts@4.x.x
```
