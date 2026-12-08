import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient({
  log: process.env.PRISMA_LOG ? ["query", "warn", "error"] : ["warn", "error"],
  // A hosted database adds network latency to every statement; the 5 s default
  // is too tight for multi-step transactions such as conversions and imports.
  transactionOptions: { maxWait: 10_000, timeout: 30_000 },
});
