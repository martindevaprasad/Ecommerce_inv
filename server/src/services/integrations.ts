/**
 * Per-studio integration settings (photo storage, email, WhatsApp).
 *
 * An owner enters the keys in Settings → Integrations. They are stored as one
 * AES-256-GCM encrypted blob per integration and decrypted only here, on the
 * server. The browser is told which secrets are set, never their values.
 *
 * Resolution order for each integration:
 *   1. what the studio saved in the app
 *   2. the server's environment variables (see config.ts) — a deployment-wide default
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { badRequest } from "../shared/errors.js";

export type IntegrationKind = "storage" | "email" | "whatsapp";
export const INTEGRATION_KINDS: IntegrationKind[] = ["storage", "email", "whatsapp"];

export interface StorageCfg {
  endpoint?: string;
  region: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  publicUrl?: string;
  forcePathStyle: boolean;
  urlTtlSeconds: number;
}
export interface MailCfg {
  host?: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from?: string;
  replyTo?: string;
}
export interface WhatsAppCfg {
  phoneNumberId?: string;
  accessToken?: string;
  apiVersion: string;
  language: string;
  defaultCountryCode: string;
  templatePrefix: string;
}

export const storageReady = (c: StorageCfg) => !!(c.bucket && c.accessKeyId && c.secretAccessKey);
export const mailReady = (c: MailCfg) => !!(c.host && c.from);
export const whatsappReady = (c: WhatsAppCfg) => !!(c.phoneNumberId && c.accessToken);

/** Which field of each integration is the secret that must never leave the server. */
export const SECRET_FIELD = { storage: "secretAccessKey", email: "pass", whatsapp: "accessToken" } as const;

// ─── Encryption ──────────────────────────────────────────────────────────────

const keySource = process.env.SETTINGS_ENCRYPTION_KEY?.trim();
/** False when the key is derived from the database URL instead of a dedicated secret. */
export const encryptionKeySet = !!keySource;
// Without a dedicated key we derive one from the database URL, so saved settings
// still are not readable from a database dump alone. Set SETTINGS_ENCRYPTION_KEY
// in production: rotating the database password would otherwise orphan saved keys.
const key = createHash("sha256").update(keySource || `bokeh-settings:${process.env.DATABASE_URL ?? "local"}`).digest();

export function seal(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), body.toString("base64")].join(".");
}

export function unseal<T>(sealed: string): T | null {
  try {
    const [v, iv, tag, body] = sealed.split(".");
    if (v !== "v1" || !iv || !tag || !body) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8")) as T;
  } catch {
    return null; // wrong key or damaged data
  }
}

/** Tamper-proof token (e.g. OAuth state): base64url JSON + HMAC with the settings key. */
export function signToken(value: object, ttlSeconds: number): string {
  const body = Buffer.from(JSON.stringify({ ...value, exp: Date.now() + ttlSeconds * 1000 })).toString("base64url");
  return `${body}.${createHmac("sha256", key).update(body).digest("base64url")}`;
}

export function verifyToken<T>(token: string): T | null {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", key).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp: number };
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

// ─── Resolution ──────────────────────────────────────────────────────────────

export type Source = "app" | "env" | "none";
export interface Resolved {
  storage: StorageCfg;
  mail: MailCfg;
  whatsapp: WhatsAppCfg;
  source: Record<IntegrationKind, Source>;
  /** Saved in the app but could not be decrypted (the encryption key changed). */
  unreadable: IntegrationKind[];
  savedAt: Partial<Record<IntegrationKind, { at: Date; by: string | null }>>;
}

const TTL = 30_000;
const cache = new Map<string, { at: number; value: Resolved }>();
export const forgetIntegrations = (orgId: string) => void cache.delete(orgId);

export async function integrationsFor(orgId: string): Promise<Resolved> {
  const hit = cache.get(orgId);
  if (hit && Date.now() - hit.at < TTL) return hit.value;

  const rows = await prisma.integrationSetting.findMany({ where: { organizationId: orgId } });
  const out: Resolved = {
    storage: { ...config.storage },
    mail: { ...config.mail },
    whatsapp: { ...config.whatsapp },
    source: { storage: storageReady(config.storage) ? "env" : "none", email: mailReady(config.mail) ? "env" : "none", whatsapp: whatsappReady(config.whatsapp) ? "env" : "none" },
    unreadable: [],
    savedAt: {},
  };
  for (const row of rows) {
    const kind = row.kind as IntegrationKind;
    const data = unseal<Record<string, unknown>>(row.data);
    if (!data) {
      out.unreadable.push(kind);
      continue;
    }
    out.savedAt[kind] = { at: row.updatedAt, by: row.updatedByName };
    // A saved integration replaces the environment default completely — the two are never mixed.
    if (kind === "storage") out.storage = { region: "auto", forcePathStyle: false, urlTtlSeconds: config.storage.urlTtlSeconds, ...(data as Partial<StorageCfg>) };
    else if (kind === "email") out.mail = { port: 587, secure: false, ...(data as Partial<MailCfg>) };
    else if (kind === "whatsapp") out.whatsapp = { apiVersion: "v21.0", language: "en", defaultCountryCode: "91", templatePrefix: "", ...(data as Partial<WhatsAppCfg>) };
    out.source[kind] = "app";
  }
  if (cache.size > 500) cache.clear();
  cache.set(orgId, { at: Date.now(), value: out });
  return out;
}

export async function saveIntegration(orgId: string, kind: IntegrationKind, data: object, by: string | null) {
  await prisma.integrationSetting.upsert({
    where: { organizationId_kind: { organizationId: orgId, kind } },
    create: { organizationId: orgId, kind, data: seal(data), updatedByName: by },
    update: { data: seal(data), updatedByName: by },
  });
  forgetIntegrations(orgId);
}

export async function removeIntegration(orgId: string, kind: IntegrationKind) {
  const r = await prisma.integrationSetting.deleteMany({ where: { organizationId: orgId, kind } });
  forgetIntegrations(orgId);
  return r.count > 0;
}

// ─── Safety ──────────────────────────────────────────────────────────────────

/**
 * The server connects to whatever host is entered here, so on a hosted
 * deployment refuse addresses that point back into the server's own network.
 */
export function assertPublicHost(host: string, label: string) {
  if (!config.isProd) return; // local MinIO / Mailpit are fine in development
  const h = host.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const privateV4 = /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;
  const bad =
    !h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") ||
    (isIP(h) === 4 && privateV4.test(h)) ||
    (isIP(h) === 6 && (h === "::1" || h === "::" || /^f[cd]/.test(h) || /^fe[89ab]/.test(h) || h.startsWith("::ffff:")));
  if (bad) throw badRequest(`${label} must be a public address`);
}
