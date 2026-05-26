import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

dotenv.config();

// Validasi env wajib ada sebelum config dibaca
const DEPLOYER_PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY;
const BESU_URL             = process.env.BESU_URL ?? "http://127.0.0.1:8545";
const CHAIN_ID             = parseInt(process.env.CHAIN_ID ?? "1337");

if (!DEPLOYER_PRIVATE_KEY) {
  throw new Error(
    "[hardhat.config] DEPLOYER_PRIVATE_KEY tidak ditemukan di .env\n" +
    "Salin .env.example ke .env dan isi nilai yang diperlukan."
  );
}

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.27",
    settings: {
      optimizer: {
        enabled: true,
        runs: 500,
      },
      viaIR: true,
    },
  },

  networks: {
    // Untuk development lokal (npx hardhat node)
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },

    // Besu private network (staging / production)
    besu: {
      url: BESU_URL,
      accounts: [`0x${DEPLOYER_PRIVATE_KEY.replace(/^0x/, "")}`],
      gasPrice: 0,
      gas:      0x1ffffffffffffe,
      chainId:  CHAIN_ID,
    },
  },

  // Path output typechain
  typechain: {
    outDir: "typechain-types",
    target: "ethers-v6",
  },
};

export default config;