// Prisma CLI config. With this file present Prisma no longer auto-loads .env,
// so load the same files the API uses (root .env.local from `neon deploy`).
import "./src/env.ts";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
});
