import { useState, type ReactNode } from "react";
import { IconArchive, IconArchiveOff, IconDotsVertical, IconTrash } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { Button, Menu, MenuItem, MenuSeparator } from "@/components/ui";
import { ConfirmModal } from "./ConfirmModal";

const COPY = {
  lead: {
    path: "leads", noun: "enquiry", keys: [["leads"], ["lead"], ["dash"], ["tasks"]],
    archive: "It leaves the pipeline and everyday lists. Its notes and history are kept, and you can restore it from the Archived filter.",
    remove: "The enquiry, its notes and its follow-up task are removed for good. Quotations already made for it are kept.",
  },
  customer: {
    path: "customers", noun: "customer", keys: [["customers"], ["customer"], ["dash"]],
    archive: "They are hidden from the customer list and from search when creating bookings. Their bookings, invoices and galleries stay exactly as they are.",
    remove: "Only customers with no bookings, invoices, payments or galleries can be deleted. This can't be undone.",
  },
  booking: {
    path: "bookings", noun: "booking", keys: [["bookings"], ["booking"], ["dash"], ["calendar"], ["tasks"], ["invoices"], ["finance"], ["leads"], ["galleries"]],
    archive: "It is hidden from the bookings list and calendar. Invoices, payments and galleries are kept, and you can restore it from the Archived filter.",
    remove: "The booking with its events, crew, tasks, unpaid invoices and galleries is removed for good. The original enquiry goes back to the pipeline.",
  },
} as const;

/**
 * The "⋮" menu on a lead, customer or booking: archive / restore / delete,
 * each behind a confirmation that says in plain words what will happen.
 */
export function RecordMenu({
  kind, id, name, archived, canArchive, canDelete, onGone, children, trigger,
}: {
  kind: keyof typeof COPY;
  id: string;
  name: string;
  archived: boolean;
  canArchive: boolean;
  canDelete: boolean;
  /** Called after the record was archived or deleted (close the drawer, go back to the list). */
  onGone?: (how: "archived" | "deleted") => void;
  /** Extra menu items shown above archive / delete. */
  children?: (close: () => void) => ReactNode;
  trigger?: ReactNode;
}) {
  const copy = COPY[kind];
  const [ask, setAsk] = useState<"archive" | "delete" | null>(null);
  const keys = copy.keys.map((k) => [...k]);
  const archive = useAction((to: boolean) => api.post(`/${copy.path}/${id}/archive`, { archived: to }).then(() => to), {
    success: (to) => (to ? `Archived ${name}` : `Restored ${name}`),
    invalidate: keys,
    onSuccess: (to) => { setAsk(null); if (to) onGone?.("archived"); },
  });
  const remove = useAction(() => api.delete(`/${copy.path}/${id}`), { success: `Deleted ${name}`, invalidate: keys, onSuccess: () => { setAsk(null); onGone?.("deleted"); } });
  if (!canArchive && !canDelete && !children) return null;

  return (
    <>
      <Menu align="right" title={name} trigger={() => trigger ?? <Button aria-label="More actions" icon={<IconDotsVertical size={17} />} />}>
        {(close) => (
          <>
            {children?.(close)}
            {children && (canArchive || canDelete) && <MenuSeparator />}
            {canArchive && (archived
              ? <MenuItem icon={<IconArchiveOff size={15} />} onClick={() => { close(); archive.mutate(false); }}>Restore from archive</MenuItem>
              : <MenuItem icon={<IconArchive size={15} />} onClick={() => { close(); setAsk("archive"); }}>Archive</MenuItem>)}
            {canDelete && <MenuItem danger icon={<IconTrash size={15} />} onClick={() => { close(); setAsk("delete"); }}>Delete</MenuItem>}
          </>
        )}
      </Menu>
      <ConfirmModal open={ask === "archive"} onClose={() => setAsk(null)} onConfirm={() => archive.mutate(true)} loading={archive.isPending} title={`Archive this ${copy.noun}?`} confirmLabel="Archive">
        <p className="font-medium text-ink-800">{name}</p>
        <p>{copy.archive}</p>
      </ConfirmModal>
      <ConfirmModal open={ask === "delete"} onClose={() => setAsk(null)} onConfirm={() => remove.mutate(undefined)} loading={remove.isPending} danger title={`Delete this ${copy.noun}?`} confirmLabel="Delete for good">
        <p className="font-medium text-ink-800">{name}</p>
        <p>{copy.remove}</p>
        <p>If it has history worth keeping, archive it instead.</p>
      </ConfirmModal>
    </>
  );
}

/** Amber strip shown at the top of an archived record. */
export function ArchivedNote({ noun }: { noun: string }) {
  return <p className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900"><IconArchive size={16} className="shrink-0" /> This {noun} is archived. It is hidden from everyday lists — use “Restore from archive” in the ⋮ menu to bring it back.</p>;
}
