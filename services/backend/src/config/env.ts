import "dotenv/config";

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export const env = {
  // Server
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: parseInt(process.env.PORT || "3000"),

  // Database
  DB_HOST: requireEnv("DB_HOST"),
  DB_PORT: parseInt(process.env.DB_PORT || "5432"),
  DB_USER: requireEnv("DB_USER"),
  DB_PASSWORD: requireEnv("DB_PASSWORD"),
  DB_NAME: requireEnv("DB_NAME"),
  DATABASE_URL: requireEnv("DATABASE_URL"),

  // JWT — HIGH-004: NO fallback secret
  JWT_SECRET: requireEnv("JWT_SECRET"),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "1d",

  // Redis — CRIT-005: blacklist store
  REDIS_URL: requireEnv("REDIS_URL"),

  // CORS — CRIT-006: specific origins
  CORS_ORIGINS: (process.env.CORS_ORIGINS || "").split(",").filter(Boolean),

  // Wallet service
  WALLET_URL: requireEnv("WALLET_URL"),
  API_KEY: requireEnv("API_KEY"),

  // Blockchain — CRIT-001: still from env (use KMS/Vault in prod)
  BESU_RPC_URL: requireEnv("BESU_RPC_URL"),
  BLOCKCHAIN_PRIVATE_KEY: requireEnv("BLOCKCHAIN_PRIVATE_KEY"),
  CHAIN_ID: parseInt(process.env.CHAIN_ID || "1337"),

  // Smart contract addresses
  CONTRACT_PROJECT_MANAGER: requireEnv("CONTRACT_PROJECT_MANAGER"),
  CONTRACT_PROJECT_TOKEN: requireEnv("CONTRACT_PROJECT_TOKEN"),
  CONTRACT_DIVIDEN_DISTRIBUTOR: requireEnv("CONTRACT_DIVIDEN_DISTRIBUTOR"),
};
