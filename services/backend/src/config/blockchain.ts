import { ethers } from "ethers";
import { env } from "./env.js";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadABI(filename: string): any[] {
  const abiPath = path.join(__dirname, "../../contractABI", filename);
  if (!fs.existsSync(abiPath)) {
    throw new Error(`ABI file not found: ${abiPath}`);
  }
  return JSON.parse(fs.readFileSync(abiPath, "utf8"));
}

export const provider = new ethers.JsonRpcProvider(env.BESU_RPC_URL, {
  chainId: env.CHAIN_ID,
  name: "besu-koperasi",
});

export const signer = new ethers.Wallet(env.BLOCKCHAIN_PRIVATE_KEY, provider);

let _projectManager: ethers.Contract;
let _projectToken: ethers.Contract;
let _dividenDistributor: ethers.Contract;

export async function initContracts() {
  try {
    const signerAddress = await signer.getAddress();
    console.log("[Blockchain] Signer address:", signerAddress);

    _projectManager = new ethers.Contract(
      env.CONTRACT_PROJECT_MANAGER,
      loadABI("ProjectManager.json"),
      signer
    );

    _projectToken = new ethers.Contract(
      env.CONTRACT_PROJECT_TOKEN,
      loadABI("ProjectToken.json"),
      signer
    );

    _dividenDistributor = new ethers.Contract(
      env.CONTRACT_DIVIDEN_DISTRIBUTOR,
      loadABI("DividenDistributor.json"),
      signer
    );

    console.log("[Blockchain] Contracts initialized");
    console.log("  ProjectManager   :", env.CONTRACT_PROJECT_MANAGER);
    console.log("  ProjectToken     :", env.CONTRACT_PROJECT_TOKEN);
    console.log("  DividenDistributor:", env.CONTRACT_DIVIDEN_DISTRIBUTOR);
  } catch (error) {
    console.error("[Blockchain] Init failed:", error);
    throw error;
  }
}

export function getProjectManager() {
  if (!_projectManager) throw new Error("Contracts not initialized");
  return _projectManager;
}

export function getProjectToken() {
  if (!_projectToken) throw new Error("Contracts not initialized");
  return _projectToken;
}

export function getDividenDistributor() {
  if (!_dividenDistributor) throw new Error("Contracts not initialized");
  return _dividenDistributor;
}
