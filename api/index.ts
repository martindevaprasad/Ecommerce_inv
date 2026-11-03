/**
 * Vercel serverless entry point. Every /api/* request is rewritten here
 * (see vercel.json) and handed to the same Fastify app used in local dev.
 * The app is built once per warm instance and reused across invocations.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../server/src/app.js";

let appPromise: Promise<FastifyInstance> | undefined;

async function getApp() {
  const app = await buildApp();
  await app.ready();
  return app;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  appPromise ??= getApp().catch((err) => {
    // Don't cache a failed boot; the next request retries.
    appPromise = undefined;
    throw err;
  });
  const app = await appPromise;
  app.server.emit("request", req, res);
}
