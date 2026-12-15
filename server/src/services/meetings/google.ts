/**
 * Google Meet, through the Google Calendar API.
 *
 * Meet has no "create meeting" call of its own: we create a Calendar event on
 * the studio's primary calendar with a conferenceData.createRequest, and Google
 * attaches a Meet link to it. The studio signs in once with OAuth; we keep the
 * refresh token (sealed) and get short-lived access tokens from it.
 */
import { randomUUID } from "node:crypto";
import { config } from "../../config.js";
import { ProviderError, ReauthRequired, call, type ConnectionData, type MeetingInput, type MeetingProvider, type ProviderMeeting } from "./types.js";

const SCOPE_EVENTS = "https://www.googleapis.com/auth/calendar.events";
const SCOPES = ["openid", "email", SCOPE_EVENTS];
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
}
interface GoogleEvent {
  id: string;
  hangoutLink?: string;
  conferenceData?: { createRequest?: { status?: { statusCode?: string } }; entryPoints?: { entryPointType: string; uri: string; pin?: string }[] };
}

const auth = (d: ConnectionData) => ({ authorization: `Bearer ${d.accessToken}`, "content-type": "application/json" });

function tokenForm(params: Record<string, string>) {
  return {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.meetings.googleClientId!, client_secret: config.meetings.googleClientSecret!, ...params }),
  };
}

/** The email inside Google's ID token. It came straight from Google over TLS, so the payload is read without re-verifying. */
function emailFromIdToken(idToken?: string): string | null {
  try {
    const payload = JSON.parse(Buffer.from(idToken!.split(".")[1], "base64url").toString("utf8")) as { email?: string };
    return payload.email ?? null;
  } catch {
    return null;
  }
}

function eventBody(input: MeetingInput) {
  return {
    summary: input.title,
    description: input.agenda ?? undefined,
    start: { dateTime: input.startsAt.toISOString(), timeZone: input.timeZone },
    end: { dateTime: input.endsAt.toISOString(), timeZone: input.timeZone },
    attendees: input.attendees.map((a) => ({ email: a.email, displayName: a.name })),
    // Clients hear about the meeting through the studio's own email/WhatsApp messages.
    guestsCanInviteOthers: false,
  };
}

function toMeeting(e: GoogleEvent): ProviderMeeting | null {
  const video = e.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video");
  const joinUrl = e.hangoutLink ?? video?.uri;
  return joinUrl ? { externalId: e.id, joinUrl, passcode: video?.pin ?? null } : null;
}

export const googleMeet: MeetingProvider = {
  manifest: {
    id: "google_meet",
    label: "Google Meet",
    auth: "oauth",
    description: "Meetings are added to the connected Google account's calendar with a Meet link.",
  },

  available: () => !!(config.meetings.googleClientId && config.meetings.googleClientSecret),

  authUrl(state, redirectUri) {
    const q = new URLSearchParams({
      client_id: config.meetings.googleClientId!,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: SCOPES.join(" "),
      access_type: "offline",
      // Always ask, so Google returns a refresh token even on a reconnect.
      prompt: "consent",
      include_granted_scopes: "true",
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
  },

  async exchangeCode(code, redirectUri) {
    const t = await call<TokenResponse>("Google", TOKEN_URL, tokenForm({ code, redirect_uri: redirectUri, grant_type: "authorization_code" }));
    if (!t.refresh_token) throw new ProviderError("Google did not return a refresh token. Remove this app's access at myaccount.google.com/permissions and connect again.");
    if (!t.scope?.split(" ").includes(SCOPE_EVENTS)) throw new ProviderError("Calendar access was not granted. Connect again and leave “See, edit, share and delete calendar events” ticked.");
    return {
      data: { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: Date.now() + t.expires_in * 1000, scope: t.scope },
      accountEmail: emailFromIdToken(t.id_token),
    };
  },

  async refresh(d) {
    if (!d.refreshToken) throw new ReauthRequired("Google: no refresh token saved");
    const t = await call<TokenResponse>("Google", TOKEN_URL, tokenForm({ refresh_token: String(d.refreshToken), grant_type: "refresh_token" }));
    return { ...d, accessToken: t.access_token, expiresAt: Date.now() + t.expires_in * 1000, ...(t.refresh_token ? { refreshToken: t.refresh_token } : {}) };
  },

  async revoke(d) {
    const token = d.refreshToken ?? d.accessToken;
    if (token) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(String(token))}`, { method: "POST", signal: AbortSignal.timeout(10_000) }).catch(() => undefined);
  },

  async whoami(d) {
    const cal = await call<{ id: string }>("Google", "https://www.googleapis.com/calendar/v3/calendars/primary", { headers: auth(d) });
    return cal.id;
  },

  async createMeeting(d, input) {
    const e = await call<GoogleEvent>("Google", `${EVENTS}?conferenceDataVersion=1&sendUpdates=none`, {
      method: "POST",
      headers: auth(d),
      body: JSON.stringify({ ...eventBody(input), conferenceData: { createRequest: { requestId: randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } } }),
    });
    let m = toMeeting(e);
    // The Meet link is usually ready at once; if Google is still creating it, ask again briefly.
    for (let i = 0; !m && i < 3; i++) {
      await new Promise((r) => setTimeout(r, 800));
      m = toMeeting(await call<GoogleEvent>("Google", `${EVENTS}/${encodeURIComponent(e.id)}`, { headers: auth(d) }));
    }
    if (!m) {
      await this.deleteMeeting(d, e.id).catch(() => undefined);
      throw new ProviderError("Google created the event but not a Meet link. Check that Google Meet is enabled for this Google account.");
    }
    return m;
  },

  async updateMeeting(d, externalId, input) {
    const e = await call<GoogleEvent>("Google", `${EVENTS}/${encodeURIComponent(externalId)}?conferenceDataVersion=1&sendUpdates=none`, { method: "PATCH", headers: auth(d), body: JSON.stringify(eventBody(input)) });
    return toMeeting(e);
  },

  async deleteMeeting(d, externalId) {
    // 404/410: already gone on Google's side, which is what we wanted.
    await call("Google", `${EVENTS}/${encodeURIComponent(externalId)}?sendUpdates=none`, { method: "DELETE", headers: auth(d), okStatuses: [404, 410] });
  },
};
