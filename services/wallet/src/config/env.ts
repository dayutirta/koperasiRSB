import "dotenv/config";

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`[ENV] Missing required variable: ${key}`);
  return val;
}

function optional(key: string, fallback = ""): string {
  return process.env[key] ?? fallback;
}

export const env = {
  port: parseInt(optional("PORT", "3001"), 10),
  nodeEnv: optional("NODE_ENV", "development"),
  isSandbox: optional("BRI_ENV", "sandbox") === "sandbox",

  db: {
    url: required("DATABASE_URL"),
  },

  redis: {
    url: optional("REDIS_URL", "redis://localhost:6379"),
  },

  apiKey: required("API_KEY"),

  cors: {
    origins: optional("CORS_ORIGINS", "http://localhost:3000").split(","),
  },

  upload: {
    dir: optional("UPLOAD_DIR", "./uploads"),
  },

  bri: {
    baseUrl: optional("BRI_BASE_URL", "https://sandbox.partner.api.bri.co.id"),
    clientId: required("BRI_CLIENT_ID"),
    clientSecret: required("BRI_CLIENT_SECRET"),
    channelId: optional("BRI_CHANNEL_ID", "00009"),
    partnerId: optional("BRI_PARTNER_ID", ""),
    partnerServiceId: optional("BRI_PARTNER_SERVICE_ID", "88899999"),
    sourceAccount: optional("BRI_SOURCE_ACCOUNT", "123456789"),
    privateKey: optional("BRI_PRIVATE_KEY", ""),
    publicKey: optional("BRI_PUBLIC_KEY", ""),
  },

  // VA aktif saat BRI sudah approve — set VA_ENABLED=true di .env
  vaEnabled: optional("VA_ENABLED", "false") === "true",
};