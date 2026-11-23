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
        className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#102A43]/55 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
      >
            <div className="animate-fade-in-up w-full max-w-md rounded-2xl border border-slate-200/90 bg-white shadow-2xl">
              <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
                <div>
                  <h3 className="text-base font-bold text-[#102A43]">{title}</h3>
                  {description && <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{description}</p>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#102A43]"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {children && <div className="px-6 py-4">{children}</div>}

                <div className="flex justify-end gap-2.5 rounded-b-2xl border-t border-slate-100 bg-[#F5F8FC]/60 px-6 py-3.5">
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
