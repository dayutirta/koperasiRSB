import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { env } from "../config/env.js";

async function main() {
  const connection = postgres(env.DATABASE_URL, { max: 1 });
  const db = drizzle(connection);

  console.log("[Migrate] Running migrations...");
  await migrate(db, { migrationsFolder: "./src/db/migrations" });
  console.log("[Migrate] Done.");

  await connection.end();
}

main().catch((e) => {
  console.error("[Migrate] Error:", e);
  process.exit(1);
});
