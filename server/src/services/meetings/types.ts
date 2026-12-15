/**
 * The contract every video-meeting provider implements.
 *
 * A provider is one file in this folder plus one line in registry.ts. The
 * Settings screen draws itself from `manifest`, so adding Microsoft Teams (or
 * anything else) needs no change to the web app.
 */

export type ProviderId = "google_meet" | "zoom";

export interface ManifestField {
  key: string;
  label: string;
  placeholder?: string;
  hint?: string;
  /** Never sent back to the browser; leave empty on edit to keep the saved value. */
  secret?: boolean;
  required?: boolean;
}

export interface ProviderManifest {
  id: ProviderId;
  label: string;
  /** "oauth": the studio signs in with the provider. "credentials": the studio pastes API keys. */
  auth: "oauth" | "credentials";
  description: string;
  /** Credentials providers: the form shown in Settings. */
  fields?: ManifestField[];
  /** Step-by-step setup notes shown above the form. */
  setup?: string[];
  /** The provider can push changes back to us (shown with the webhook address). */
  webhooks?: boolean;
}

/** Whatever a provider needs to call its API, sealed in MeetingConnection.data. */
export interface ConnectionData {
  accessToken?: string;
  refreshToken?: string;
  /** Epoch ms. */
  expiresAt?: number;
  scope?: string;
  /** Credentials providers keep the pasted values here too. */
  [key: string]: unknown;
}

export interface MeetingInput {
  title: string;
  agenda?: string | null;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
  attendees: { email: string; name?: string }[];
}

export interface ProviderMeeting {
  externalId: string;
  joinUrl: string;
  hostUrl?: string | null;
  passcode?: string | null;
}

/** A provider-side change, from a webhook. */
export interface MeetingChange {
  externalId: string;
  status?: "STARTED" | "ENDED" | "CANCELLED";
  startsAt?: Date;
  /** Length in minutes; the end time is worked out from the (new or saved) start. */
  durationMinutes?: number;
  title?: string;
}

export interface MeetingProvider {
  manifest: ProviderManifest;
  /** False when the deployment lacks what the provider needs (e.g. no Google OAuth client). */
  available(): boolean;

  // OAuth providers
  authUrl?(state: string, redirectUri: string): string;
  exchangeCode?(code: string, redirectUri: string): Promise<{ data: ConnectionData; accountEmail: string | null }>;
  revoke?(data: ConnectionData): Promise<void>;

  // Credentials providers: check what was pasted and return what to store.
  connectWithCredentials?(fields: Record<string, string>): Promise<{ data: ConnectionData; accountEmail: string | null }>;

  /** Fresh tokens when the current ones are close to expiry. Throw ReauthRequired if the grant is gone. */
  refresh(data: ConnectionData): Promise<ConnectionData>;
  /** A cheap authenticated call, for "Test connection". Returns the account it reached. */
  whoami(data: ConnectionData): Promise<string>;

  createMeeting(data: ConnectionData, input: MeetingInput): Promise<ProviderMeeting>;
  updateMeeting(data: ConnectionData, externalId: string, input: MeetingInput): Promise<ProviderMeeting | null>;
  deleteMeeting(data: ConnectionData, externalId: string): Promise<void>;

  // Webhooks
  verifyWebhook?(data: ConnectionData, rawBody: string, headers: Record<string, string | string[] | undefined>): boolean;
  /** Answers a provider's endpoint check (Zoom's URL validation), or null when the body is a normal event. */
  webhookChallenge?(data: ConnectionData, body: unknown): object | null;
  parseWebhook?(body: unknown): MeetingChange[];
}

/** The provider no longer accepts our tokens: the studio must connect again. */
export class ReauthRequired extends Error {}

/** An error the provider returned, with its own message when it gave one. */
export class ProviderError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

/** fetch + JSON with a provider-labelled error. 204 → null. */
export async function call<T>(label: string, url: string, init: RequestInit & { okStatuses?: number[] } = {}): Promise<T> {
  const res = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(15_000) });
  if (res.status === 204 || init.okStatuses?.includes(res.status)) return null as T;
  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    const msg = body?.error_description ?? body?.error?.message ?? body?.message ?? (typeof body?.error === "string" ? body.error : null) ?? res.statusText;
    if (res.status === 400 && body?.error === "invalid_grant") throw new ReauthRequired(`${label}: access was revoked or expired`);
    if (res.status === 401) throw new ReauthRequired(`${label}: ${msg}`);
    throw new ProviderError(`${label} ${res.status}: ${msg}`, res.status);
  }
  return body as T;
}

export const minutesBetween = (a: Date, b: Date) => Math.max(1, Math.round((b.getTime() - a.getTime()) / 60_000));
