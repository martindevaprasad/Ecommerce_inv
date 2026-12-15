/**
 * Video meetings: the provider registry and the studio's connections to them.
 *
 *   PROVIDERS        every provider the app knows; add one here to offer it.
 *   withConnection   loads a studio's sealed tokens, refreshes them when they
 *                    are about to expire, runs the call, and saves new tokens.
 *                    If the provider refuses us, the connection is marked
 *                    NEEDS_REAUTH and Settings asks the owner to reconnect.
 *
 * Tokens are refreshed on demand rather than by a timer, because the app also
 * runs serverless where nothing stays in memory between requests.
 */
import type { MeetingConnection } from "@prisma/client";
import { prisma } from "../../db.js";
import { AppError, badRequest } from "../../shared/errors.js";
import { seal, unseal } from "../integrations.js";
import { googleMeet } from "./google.js";
import { zoom } from "./zoom.js";
import { ProviderError, ReauthRequired, type ConnectionData, type MeetingProvider, type ProviderId } from "./types.js";

export * from "./types.js";

export const PROVIDERS: Record<ProviderId, MeetingProvider> = { google_meet: googleMeet, zoom };
export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export function providerOf(id: string): MeetingProvider {
  const p = PROVIDERS[id as ProviderId];
  if (!p) throw new AppError(404, "NOT_FOUND", "Unknown meeting provider");
  return p;
}

export async function saveConnection(orgId: string, provider: ProviderId, data: ConnectionData, accountEmail: string | null, by: string | null) {
  const fields = { data: seal(data), accountEmail, status: "ACTIVE", lastError: null, connectedBy: by };
  return prisma.meetingConnection.upsert({
    where: { organizationId_provider: { organizationId: orgId, provider } },
    create: { organizationId: orgId, provider, ...fields },
    update: fields,
  });
}

export function connectionData(conn: MeetingConnection): ConnectionData {
  const data = unseal<ConnectionData>(conn.data);
  if (!data) throw new AppError(409, "REAUTH", "The saved connection can no longer be read because the server's encryption key changed. Connect again in Settings.");
  return data;
}

async function markReauth(conn: MeetingConnection, message: string) {
  await prisma.meetingConnection.update({ where: { id: conn.id }, data: { status: "NEEDS_REAUTH", lastError: message.slice(0, 500) } });
}

const reauthError = (p: MeetingProvider) => new AppError(409, "REAUTH", `${p.manifest.label} needs to be connected again. Open Settings → Integrations and reconnect it.`);

/**
 * Run `fn` with a working access token for the studio's connection to `providerId`.
 * Retries once with a fresh token when the provider says the token is no longer valid.
 */
export async function withConnection<T>(orgId: string, providerId: string, fn: (data: ConnectionData, provider: MeetingProvider) => Promise<T>): Promise<T> {
  const provider = providerOf(providerId);
  const conn = await prisma.meetingConnection.findUnique({ where: { organizationId_provider: { organizationId: orgId, provider: provider.manifest.id } } });
  if (!conn) throw badRequest(`${provider.manifest.label} is not connected. An owner or admin can connect it in Settings → Integrations.`);
  if (conn.status === "NEEDS_REAUTH") throw reauthError(provider);
  let data = connectionData(conn);

  const refresh = async () => {
    try {
      data = await provider.refresh(data);
    } catch (e) {
      if (e instanceof ReauthRequired) {
        await markReauth(conn, e.message);
        throw reauthError(provider);
      }
      throw asAppError(provider, e);
    }
    await prisma.meetingConnection.update({ where: { id: conn.id }, data: { data: seal(data), lastError: null } });
  };

  if (!data.accessToken || !data.expiresAt || data.expiresAt - Date.now() < 60_000) await refresh();
  try {
    return await fn(data, provider);
  } catch (e) {
    if (!(e instanceof ReauthRequired)) throw asAppError(provider, e);
    await refresh(); // the token was revoked or expired early: try once more with a new one
    try {
      return await fn(data, provider);
    } catch (e2) {
      if (e2 instanceof ReauthRequired) {
        await markReauth(conn, e2.message);
        throw reauthError(provider);
      }
      throw asAppError(provider, e2);
    }
  }
}

/** Provider failures reach the browser as a readable 502 rather than "Something went wrong". */
export function asAppError(p: MeetingProvider, e: unknown): Error {
  if (e instanceof AppError) return e;
  if (e instanceof ProviderError) return new AppError(502, "PROVIDER", e.message);
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return new AppError(504, "PROVIDER_TIMEOUT", `${p.manifest.label} did not answer in time. Try again.`);
  if (e instanceof TypeError) return new AppError(502, "PROVIDER", `Could not reach ${p.manifest.label}: ${e.message}`);
  return e as Error;
}
