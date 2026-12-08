import type { ReactNode } from "react";
import { IconAlertTriangle, IconArchive } from "@tabler/icons-react";
import { Button, Modal } from "@/components/ui";

/** "Are you sure?" for archive, delete and other one-way actions. */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  children,
  confirmLabel,
  danger,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={title}
      icon={danger ? <IconAlertTriangle size={18} /> : <IconArchive size={18} />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="space-y-2 text-sm leading-relaxed text-ink-600">{children}</div>
    </Modal>
  );
}
