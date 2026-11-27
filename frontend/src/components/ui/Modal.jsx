import React from "react";
import { X } from "lucide-react";
import Button from "./Button.jsx";

export default function Modal({
  open,
  title,
  description,
  onClose,
  onConfirm,
  confirmText = "Confirm",
  confirmVariant = "primary",
  children,
}) {
  if (!open) return null;

  return (
    <div
      className="safe-top safe-bottom fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <span
          aria-hidden="true"
          className="block h-1 w-full shrink-0 bg-gradient-to-r from-[#2563EB] to-[#0D9488]"
        />
        <div className="flex shrink-0 items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-base font-bold text-[#102A43]">{title}</h3>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#102A43]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children && <div className="overflow-y-auto px-5 py-4 sm:px-6">{children}</div>}

        <div className="flex shrink-0 justify-end gap-2.5 border-t border-slate-100 bg-[#F4F7FC] px-5 py-3.5 sm:px-6">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          {onConfirm && (
            <Button variant={confirmVariant} size="sm" onClick={onConfirm}>
              {confirmText}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
