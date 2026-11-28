"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { ToastContainer } from "@/components/Toast";

export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-dialog-autofocus]")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={className ? `workbench-dialog ${className}` : "workbench-dialog"}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open ? (
        <div className="workbench-dialog-content">
          <div className="workbench-dialog-heading">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="workbench-icon-button" onClick={onClose} aria-label="Close dialog">
              <span className="workbench-icon" data-icon="close" aria-hidden />
            </button>
          </div>
          {children}
          <ToastContainer withinDialog />
          {actions ? <div className="workbench-dialog-actions">{actions}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}
