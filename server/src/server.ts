import { buildApp } from "./app.js";
import { config } from "./config.js";
import { startScheduler } from "./services/jobs.js";

const app = await buildApp();
await app.listen({ port: config.port, host: "0.0.0.0" });
console.log(`Kromac API listening on http://localhost:${config.port}/api/v1`);

// Background jobs (message delivery, reminders, overdue invoices…) run on a
// timer here. Serverless deployments call GET /api/v1/jobs/cron instead.
if (config.jobs.inProcess) startScheduler();
