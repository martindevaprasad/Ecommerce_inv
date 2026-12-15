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

  /**
   * S3-compatible object storage (AWS S3, Cloudflare R2, Backblaze B2, MinIO…).
   * Photos upload straight from the browser with presigned URLs; leave these
   * unset and the app keeps registering placeholder images. See docs/INTEGRATIONS.md.
   */
  storage: {
    endpoint: env("STORAGE_ENDPOINT"),
    region: env("STORAGE_REGION") ?? "auto",
    bucket: env("STORAGE_BUCKET"),
    accessKeyId: env("STORAGE_ACCESS_KEY_ID"),
    secretAccessKey: env("STORAGE_SECRET_ACCESS_KEY"),
    /** Public base URL (CDN or r2.dev domain). Unset = short-lived signed links. */
    publicUrl: env("STORAGE_PUBLIC_URL")?.replace(/\/+$/, ""),
    forcePathStyle: process.env.STORAGE_FORCE_PATH_STYLE === "true",
    urlTtlSeconds: Number(process.env.STORAGE_URL_TTL ?? 3600),
  },

  /** Outgoing email over SMTP (works with SES, Zoho, Google Workspace, Resend, Brevo…). */
  mail: {
    host: env("SMTP_HOST"),
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    user: env("SMTP_USER"),
    pass: env("SMTP_PASS"),
    from: env("MAIL_FROM"),
    replyTo: env("MAIL_REPLY_TO"),
  },

  /** WhatsApp Business Cloud API (Meta). Business-initiated messages must use approved templates. */
  whatsapp: {
    phoneNumberId: env("WHATSAPP_PHONE_NUMBER_ID"),
    accessToken: env("WHATSAPP_ACCESS_TOKEN"),
    apiVersion: process.env.WHATSAPP_API_VERSION ?? "v21.0",
    language: process.env.WHATSAPP_TEMPLATE_LANG ?? "en",
    defaultCountryCode: process.env.WHATSAPP_DEFAULT_COUNTRY_CODE ?? "91",
    /** Prefix added to every template name, e.g. "venus_" → "venus_booking_confirmed". */
    templatePrefix: process.env.WHATSAPP_TEMPLATE_PREFIX ?? "",
  },

  /**
   * Public address of this app, used to build OAuth redirect and webhook URLs.
   * Defaults to WEB_ORIGIN (the API is served under /api on the same host).
   */
  appUrl: (env("APP_URL") ?? env("WEB_ORIGIN") ?? "http://localhost:5173").replace(/\/+$/, ""),

  /**
   * Video meetings. Google Meet needs one OAuth client for the whole deployment
   * (Google Cloud → APIs & Services → Credentials); each studio then signs in
   * with its own Google account. Zoom needs nothing here: each studio pastes its
   * own Server-to-Server OAuth app credentials. See docs/INTEGRATIONS.md.
   */
  meetings: {
    googleClientId: env("GOOGLE_CLIENT_ID"),
    googleClientSecret: env("GOOGLE_CLIENT_SECRET"),
  },

  jobs: {
    /** The long-running server runs jobs on a timer; serverless deployments call /jobs/cron instead. */
    inProcess: process.env.JOBS_IN_PROCESS !== "false" && !process.env.VERCEL,
    cronSecret: env("CRON_SECRET"),
  },
};

function env(name: string) {
  const v = process.env[name]?.trim();
  return v ? v : undefined;
}
