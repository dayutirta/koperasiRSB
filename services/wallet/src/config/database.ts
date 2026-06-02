import { drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";
import { env } from "./env.js";
import * as schema from "../db/schema.js";

const { Pool } = pkg;

const pool = new Pool({
  connectionString: env.db.url,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on("error", (err) => {
  console.error("[DB] Unexpected error on idle client:", err);
});

export const db = drizzle(pool, { schema });
export { pool };
