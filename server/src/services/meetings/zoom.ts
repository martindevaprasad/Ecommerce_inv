/**
 * Zoom, through a Server-to-Server OAuth app that the studio creates in its own
 * Zoom account and pastes here. No Zoom Marketplace review is needed, and
 * meetings are hosted by the account that owns the app.
 *
 * Access tokens last an hour and are fetched with the app's credentials, so
 * there is no refresh token: "refresh" simply asks for a new token.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { ProviderError, ReauthRequired, call, minutesBetween, type ConnectionData, type MeetingChange, type MeetingInput, type MeetingProvider } from "./types.js";

const API = "https://api.zoom.us/v2";

interface ZoomMeeting {
  id: number;
  join_url: string;
  start_url?: string;
  password?: string;
}

const auth = (d: ConnectionData) => ({ authorization: `Bearer ${d.accessToken}`, "content-type": "application/json" });
/** Zoom wants UTC as yyyy-MM-ddTHH:mm:ssZ, without milliseconds. */
const zoomTime = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");

async function fetchToken(accountId: string, clientId: string, clientSecret: string) {
  try {
    const t = await call<{ access_token: string; expires_in: number; scope?: string }>(
      "Zoom",
      `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(accountId)}`,
      { method: "POST", headers: { authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}` } },
    );
    return { accessToken: t.access_token, expiresAt: Date.now() + t.expires_in * 1000, scope: t.scope };
  } catch (e) {
    // Zoom answers 400 "Invalid client_id or client_secret" for bad credentials — the studio must re-enter them.
    if (e instanceof ProviderError && e.status === 400) throw new ReauthRequired(e.message);
    throw e;
  }
}

function meetingBody(input: MeetingInput) {
  return {
    topic: input.title.slice(0, 200),
    agenda: input.agenda?.slice(0, 2000) || undefined,
    type: 2, // scheduled meeting
    start_time: zoomTime(input.startsAt),
    duration: minutesBetween(input.startsAt, input.endsAt),
    timezone: input.timeZone,
    settings: { join_before_host: false, waiting_room: true, meeting_invitees: input.attendees.map((a) => ({ email: a.email })) },
  };
}

export const zoom: MeetingProvider = {
  manifest: {
    id: "zoom",
    label: "Zoom",
    auth: "credentials",
    description: "Meetings are created in your Zoom account through a Server-to-Server OAuth app.",
    setup: [
      "Sign in at marketplace.zoom.us with the Zoom account that should host the meetings → Develop → Build App → Server-to-Server OAuth App.",
      "Under Scopes add meeting:write:meeting:admin, meeting:update:meeting:admin, meeting:delete:meeting:admin and user:read:user:admin, then activate the app.",
      "Copy the Account ID, Client ID and Client Secret from App Credentials into the form below.",
      "Optional: under Feature → Event Subscriptions, paste the webhook address shown after saving, subscribe to Meeting started, ended, updated and deleted, and copy the Secret Token here.",
    ],
    fields: [
      { key: "accountId", label: "Account ID", required: true },
      { key: "clientId", label: "Client ID", required: true },
      { key: "clientSecret", label: "Client secret", required: true, secret: true },
      { key: "webhookSecret", label: "Webhook secret token", secret: true, hint: "Optional. Lets Zoom tell the app when a meeting starts, ends, moves or is deleted in Zoom." },
    ],
    webhooks: true,
  },

  available: () => true,

  async connectWithCredentials(f) {
    const token = await fetchToken(f.accountId, f.clientId, f.clientSecret);
    const data: ConnectionData = { accountId: f.accountId, clientId: f.clientId, clientSecret: f.clientSecret, webhookSecret: f.webhookSecret || undefined, ...token };
    return { data, accountEmail: await this.whoami(data) };
  },

  async refresh(d) {
    if (!d.accountId || !d.clientId || !d.clientSecret) throw new ReauthRequired("Zoom: credentials missing");
    return { ...d, ...(await fetchToken(String(d.accountId), String(d.clientId), String(d.clientSecret))) };
  },

  async whoami(d) {
    const me = await call<{ email: string }>("Zoom", `${API}/users/me`, { headers: auth(d) });
    return me.email;
  },

  async createMeeting(d, input) {
    const m = await call<ZoomMeeting>("Zoom", `${API}/users/me/meetings`, { method: "POST", headers: auth(d), body: JSON.stringify(meetingBody(input)) });
    return { externalId: String(m.id), joinUrl: m.join_url, hostUrl: m.start_url ?? null, passcode: m.password ?? null };
  },

  async updateMeeting(d, externalId, input) {
    // Zoom answers 204 with no body; the join link does not change.
    await call("Zoom", `${API}/meetings/${encodeURIComponent(externalId)}`, { method: "PATCH", headers: auth(d), body: JSON.stringify(meetingBody(input)) });
    return null;
  },

  async deleteMeeting(d, externalId) {
    await call("Zoom", `${API}/meetings/${encodeURIComponent(externalId)}?schedule_for_reminder=false`, { method: "DELETE", headers: auth(d), okStatuses: [404] });
  },

  verifyWebhook(d, rawBody, headers) {
    const secret = d.webhookSecret as string | undefined;
    const ts = String(headers["x-zm-request-timestamp"] ?? "");
    const sig = String(headers["x-zm-signature"] ?? "");
    if (!secret || !ts || !sig) return false;
    // Refuse replays older than five minutes.
    if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
    const expected = Buffer.from(`v0=${createHmac("sha256", secret).update(`v0:${ts}:${rawBody}`).digest("hex")}`);
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  },

  webhookChallenge(d, body) {
    const b = body as { event?: string; payload?: { plainToken?: string } };
    if (b?.event !== "endpoint.url_validation" || !b.payload?.plainToken) return null;
    const plainToken = b.payload.plainToken;
    return { plainToken, encryptedToken: createHmac("sha256", String(d.webhookSecret)).update(plainToken).digest("hex") };
  },

  parseWebhook(body) {
    const b = body as { event?: string; payload?: { object?: { id?: number | string; start_time?: string; duration?: number; topic?: string } } };
    const o = b?.payload?.object;
    if (!o?.id) return [];
    const change: MeetingChange = { externalId: String(o.id) };
    if (b.event === "meeting.started") change.status = "STARTED";
    else if (b.event === "meeting.ended") change.status = "ENDED";
    else if (b.event === "meeting.deleted") change.status = "CANCELLED";
    else if (b.event === "meeting.updated") {
      if (o.start_time) change.startsAt = new Date(o.start_time);
      if (o.duration) change.durationMinutes = o.duration;
      if (o.topic) change.title = o.topic;
    } else return [];
    return [change];
  },
};
