import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploy Module — Koperasi RSB Blockchain
 *
 * Yang di-deploy:
 *  1. ProjectManager  — lifecycle proyek & agreement 
 *  2. DividenDistributor — distribusi profit 
 * ProjectToken TIDAK di-deploy karena akan di-deploy dinamis setiap kali ada proyek baru.
 *
 * Semua contract menerima `initialOwner` dari DEPLOYER_ADDRESS di .env
 */
const DeployModule = buildModule("DeployModule", (m) => {
  // Ambil deployer address dari .env
  const deployerAddress = process.env.DEPLOYER_ADDRESS ?? "";
  if (!deployerAddress) throw new Error("Need to add your DEPLOYER_ADDRESS at.env");
  // Deploy ProjectManager
  const projectManager = m.contract("ProjectManager", [deployerAddress]);

  // Deploy DividenDistributor
  const dividenDistributor = m.contract("DividenDistributor", [deployerAddress]);

  return {
    projectManager,
    dividenDistributor,
  };
});

export default DeployModule;