import "./env.js";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  sessionDays: Number(process.env.SESSION_DAYS ?? 14),
  sessionCookie: "sd_session",
  isProd: process.env.NODE_ENV === "production",
  // Shows the one-click demo accounts on the login screen. Keep it off for
  // real customer deployments; turn it on for a public demo.
  demoMode: process.env.DEMO_MODE === "true" || process.env.NODE_ENV !== "production",
};
