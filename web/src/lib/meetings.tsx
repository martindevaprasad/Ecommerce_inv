import { useQuery } from "@tanstack/react-query";
import { IconBrandGoogle, IconBrandZoom, IconVideo } from "@tabler/icons-react";
import { api } from "./api";

/** Mirrors server/src/services/meetings/types.ts. */
export type ProviderId = "google_meet" | "zoom";

export interface MeetingProviderInfo {
  id: ProviderId;
  label: string;
  auth: "oauth" | "credentials";
  description: string;
  setup?: string[];
  fields?: { key: string; label: string; placeholder?: string; hint?: string; secret?: boolean; required?: boolean }[];
  webhooks?: boolean;
  /** False when the server lacks what this provider needs (e.g. the Google OAuth client). */
  available: boolean;
  connection: {
    status: "ACTIVE" | "NEEDS_REAUTH";
    accountEmail: string | null;
    connectedBy: string | null;
    updatedAt: string;
    lastError?: string | null;
    form?: Record<string, string> | null;
    hasSecret?: Record<string, boolean>;
    webhookUrl?: string | null;
  } | null;
}

export interface Meeting {
  id: string;
  provider: ProviderId;
  externalId: string;
  joinUrl: string;
  hostUrl: string | null;
  passcode: string | null;
  title: string;
  agenda: string | null;
  startsAt: string;
  endsAt: string;
  status: "SCHEDULED" | "STARTED" | "ENDED" | "CANCELLED";
  leadId: string | null;
  bookingId: string | null;
  createdByName: string | null;
  createdAt: string;
  lead?: { id: string; name: string } | null;
  booking?: { id: string; number: string; title: string } | null;
}

export const PROVIDER_LABEL: Record<ProviderId, string> = { google_meet: "Google Meet", zoom: "Zoom" };

export function ProviderIcon({ id, size = 16 }: { id: string; size?: number }) {
  if (id === "google_meet") return <IconBrandGoogle size={size} />;
  if (id === "zoom") return <IconBrandZoom size={size} />;
  return <IconVideo size={size} />;
}

export const useMeetingProviders = (enabled = true) =>
  useQuery({ queryKey: ["meeting-providers"], queryFn: () => api.get<{ data: MeetingProviderInfo[] }>("/meetings/providers").then((r) => r.data), enabled, staleTime: 60_000 });

export const useMeetings = (ref: { leadId?: string | null; bookingId?: string | null }) =>
  useQuery({
    queryKey: ["meetings", ref.leadId ?? null, ref.bookingId ?? null],
    queryFn: () => api.get<{ data: Meeting[] }>("/meetings", { leadId: ref.leadId, bookingId: ref.bookingId }).then((r) => r.data),
    enabled: !!(ref.leadId || ref.bookingId),
  });
