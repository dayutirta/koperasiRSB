# Blockchain Service — Koperasi RSB

Dokumen ini menjelaskan cara setup blockchain dan smart contract untuk developer.

## 1. Gambaran Sistem

```
services/blockchain/
├── contracts/                    ← Source smart contract (Solidity)
│   ├── ProjectToken.sol          ← Token ERC20 bukti kepemilikan investasi
│   ├── ProjectManager.sol        ← Manajemen proyek & agreement on-chain
│   └── DividenDistributor.sol    ← Distribusi & audit pembagian profit
│
├── besu/                         ← Private blockchain (Hyperledger Besu)
│   ├── networkConfig.json        ← Blueprint jaringan blockchain
│   ├── genesis-generate.sh       ← Generate genesis.json dan config keys
│   └── scripts/
│       ├── startall.sh           ← Jalankan semua node
│       ├── stopall.sh            ← Stop semua node
│       ├── statusall.sh          ← Cek status network
│       └── logall.sh             ← Lihat log realtime
│
├── ignition/modules/Deploy.ts    ← Script deploy contract
├── hardhat.config.ts             ← Konfigurasi Hardhat
├── .env.example
└── tsconfig.json
└── package.json
```

**Stack:** Hyperledger Besu · Solidity · Hardhat · TypeScript

---

## 2. Cara Kerja di Sistem Koperasi

### Peran masing-masing smart contract

**`ProjectManager`** — Notaris digital proyek

Setiap kali admin menyetujui proyek pendanaan baru, contract ini mencatat
proyek tersebut secara permanen di blockchain dan men-deploy `ProjectToken`
baru untuk proyek tersebut. Agreement/perjanjian pendanaan juga disimpan
on-chain sehingga tidak bisa dihapus atau diubah di kemudian hari.

**`ProjectToken`** — Bukti kepemilikan investasi

Setiap anggota yang berinvestasi mendapatkan token ERC20 sebesar nominal
investasinya. Token ini adalah bukti sah kepemilikan porsi proyek yang
tercatat di blockchain, bukan hanya di database internal koperasi.
Proporsi dividen dihitung berdasarkan jumlah token yang dipegang.

**`DividenDistributor`** — Transparansi bagi hasil

Setiap kali proyek menghasilkan profit dan dibagikan, breakdown lengkap
(berapa untuk pelaksana, pemilik, koperasi, dan pendana) dicatat on-chain.
Setelah transfer IDR berhasil, klaim dividen dicatat on-chain sebagai bukti
permanen bahwa anggota telah menerima haknya.

### Alur lengkap

```
1. Admin approve proyek
        │
        ▼
   ProjectManager.createProject()
   → Proyek tercatat on-chain
   → ProjectToken baru di-deploy

2. Agreement ditandatangani
        │
        ▼
   ProjectManager.createAgreementLetter()
   → Isi perjanjian tersimpan permanen on-chain

3. Anggota invest
        │
        ▼
   ProjectToken.createToken()
   → Token di-mint sebesar nominal investasi
   → Bukti kepemilikan on-chain

4. Proyek menghasilkan profit
        │
        ▼
   DividenDistributor.setDividenProfit()
   → Breakdown profit tercatat on-chain

5. Dividen dibayarkan (via wallet service, bukan ETH)
        │
        ▼
   DividenDistributor.recordDividenClaim()
   → Bukti pembayaran tercatat on-chain
```

---

## 3. Prasyarat & Instalasi

> **Catatan:** Semua perintah dijalankan di **WSL (Ubuntu)** kecuali disebutkan Windows/PowerShell.

### 3.1 Cek yang sudah terinstall

```bash
java -version
besu --version
node --version
```

### 3.2 Install Java 21

```bash
sudo apt update
sudo apt install -y openjdk-21-jdk
java -version
```

### 3.3 Install Besu

```bash
# Cek versi terbaru di: https://github.com/hyperledger/besu/releases
BESU_VERSION="25.7.0"

# Download
wget https://github.com/hyperledger/besu/releases/download/${BESU_VERSION}/besu-${BESU_VERSION}.tar.gz

# Extract dan install
tar -xzf besu-${BESU_VERSION}.tar.gz
sudo mv besu-${BESU_VERSION} /opt/besu
sudo ln -sf /opt/besu/bin/besu /usr/local/bin/besu

# Verifikasi
besu --version
```

### 3.4 Install Node.js 20 di WSL

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verifikasi
node --version
```

### 3.5 Install tmux

```bash
sudo apt install -y tmux
```

---

## 4. Setup Private Blockchain (Besu)

### 4.1 Generate keypair deployer

> **Catatan:** Setiap developer membuat keypair sendiri, private key dipakai untuk deploy smart contract dan menandatangani transaksi backend.

```bash
# Jalankan di WSL
mkdir -p blockchain
cd blockchain

# Generate private key baru
PRIVATE_KEY=$(node -e "const crypto=require('crypto'); console.log(crypto.randomBytes(32).toString('hex'));")
echo "Private Key: $PRIVATE_KEY"

# Dapatkan address dari private key
ADDRESS=$(node -e "
const {ethers} = require('ethers');
const w = new ethers.Wallet('0x$PRIVATE_KEY');
console.log(w.address);
")
echo "Address: $ADDRESS"

# Simpan ke .env (jangan lupa ganti <PRIVATE_KEY> dan <ADDRESS> dengan nilai di atas)
```

### 4.2 Copy folder besu ke WSL

```bash
# Jalankan di WSL
# Ganti sesuai dengan path folder besu
cp -r </koperasiRSB/services/blockchain/besu> ~/blockchain

# Beri permission execute ke semua script
chmod +x ~/blockchain/scripts/*.sh

# Verifikasi
ls ~/blockchain/
```

### 4.3 Generate genesis & node keys

```bash
cd ~/blockchain

# Jalankan generator — ganti <DEPLOYER_ADDRESS> dengan hasil dari langkah 4.1
bash scripts/genesis-generate.sh <DEPLOYER_ADDRESS>

# Verifikasi
ls config/keys/
cat config/genesis.json | grep -A3 "alloc"
```

### 4.4 Jalankan network

```bash
# Buat folder data
mkdir -p data/node{1,2,3,4}

# Start semua node
bash scripts/startall.sh

# Verifikasi
bash scripts/statusall.sh
```

## 5. Setup Smart Contract (Hardhat)

> **Catatan:** Jalankan di **PowerShell / Terminal Windows** (bukan WSL)

### 5.1 Install dependencies

```powershell
cd services/blockchain
npm install
```

### 5.2 Setup environment

```powershell
copy .env.example .env
```

Edit `.env` dan isi semua nilai:

```env
# Private key dari langkah 4.1 (tanpa prefix 0x)
DEPLOYER_PRIVATE_KEY=private_key_kamu_disini

# Address dari private key yang sama
DEPLOYER_ADDRESS=0xAddress_kamu_disini

# URL Besu (default untuk development)
BESU_URL=http://127.0.0.1:8545
CHAIN_ID=1337

# Diisi setelah deploy (langkah 6)
PROJECT_MANAGER_ADDRESS=
DIVIDEN_DISTRIBUTOR_ADDRESS=
```

### 5.3 Compile contract

**Catatan:** Pastikan Besu sudah berjalan

```powershell
npm run compile
```

Output yang diharapkan:

```
Compiled 10 Solidity files successfully (evm target: paris).
Successfully generated 36 typings!
```

---

## 6. Deploy Smart Contract

### 6.1 Pastikan Besu sudah jalan

```bash
# Di WSL
bash services/blockchain/besu/scripts/status.sh
# Semua node harus ✅
```

### 6.2 Deploy

```powershell
# Di PowerShell
cd services/blockchain
npm run deploy:besu
```

Output yang diharapkan:

```
Hardhat Ignition 🚀
Deploying [ DeployModule ]
Batch #1
  Executed DeployModule#DividenDistributor
  Executed DeployModule#ProjectManager
[ DeployModule ] successfully deployed 🚀

Deployed Addresses
DeployModule#ProjectManager     - 0xAbc...
DeployModule#DividenDistributor - 0xDef...
```

### 6.3 Simpan address contract

Copy address dari output ke `.env`:

```env
PROJECT_MANAGER_ADDRESS=0xAbc...
DIVIDEN_DISTRIBUTOR_ADDRESS=0xDef...
```

Lakukan hal yang sama di `services/backend/.env`.

> **Penting:** Setiap kali chain di-reset, contract harus di-deploy ulang
> dan address akan berubah. Perbarui `.env` di semua service yang menggunakannya.

---

## 7. Cara Menjalankan Sehari-hari

```bash
# 1. Start blockchain (WSL)
cd /blockchain/besu
bash scripts/startall.sh

# 2. Cek status
bash scripts/statusall.sh

# 3. Jalankan backend (PowerShell, terminal terpisah)
cd services/backend
npm run dev

# 4. Saat selesai — stop blockchain (WSL)
bash scripts/stopall.sh
```

---

## 8. Penjelasan Script

| Script                 | Kegunaan                                                          |
| ---------------------- | ----------------------------------------------------------------- |
| `startall.sh`          | Jalankan semua 4 node Besu di background, tunggu hingga ready     |
| `stopall.sh`           | Stop semua proses Besu                                            |
| `statusall.sh`         | Cek status tiap node, block terkini, validator, peer count        |
| `logall.sh`            | Lihat log realtime. Pakai `logall.sh 1` untuk node tertentu       |
| `npm run compile`      | Compile semua Solidity contract, generate TypeScript types        |
| `npm run deploy:besu`  | Deploy contract ke Besu network                                   |
| `npm run node`         | Jalankan Hardhat local node (alternatif Besu untuk testing cepat) |
| `npm run deploy:local` | Deploy ke Hardhat local node                                      |

---

## 9. Troubleshooting

### Error: Port 8545 already in use

```bash
# Cek proses yang pakai port
lsof -i :8545

# Kill semua proses Besu
pkill -f besu
```

### Error: Gas estimation failed / insufficient funds

Address deployer tidak punya balance. Pastikan address di `.env` sama dengan
yang ada di `genesis.json` bagian `alloc`. Kalau berbeda, update genesis dan
reset chain (hapus `besu/data/node*/`, start ulang).

### Error: Block tidak bertambah

IBFT2 butuh minimal 3 dari 4 validator online. Pastikan semua 4 node jalan:

```bash
bash scripts/status.sh
# Semua node harus berjalan
```

### Error: Reconciliation failed saat deploy ulang

Cache deploy lama masih ada. Hapus dulu:

```powershell
Remove-Item -Recurse -Force ignition\deployments
npm run deploy:besu
```

### Node crash setelah beberapa menit di WSL

WSL kadang membatasi memory. Tambahkan file `.wslconfig` di Windows:

```
# C:\Users\<NamaKamu>\.wslconfig
[wsl2]
memory=4GB
processors=2
```

Restart WSL:

```powershell
wsl --shutdown
```
