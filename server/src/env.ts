/**
 * Loads local env files for the API, Prisma CLI and seed scripts.
 * Order matters — dotenv never overrides a variable that is already set:
 *   1. real environment (Vercel injects DATABASE_URL etc. here)
 *   2. <repo>/.env.local — written by `neon deploy` / `neon env pull`
 *   3. server/.env       — app settings (PORT, DEMO_MODE, …)
 * Missing files are ignored, so this is a no-op on Vercel.
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const serverDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

config({ path: resolve(serverDir, "../.env.local") });
config({ path: resolve(serverDir, ".env") });
