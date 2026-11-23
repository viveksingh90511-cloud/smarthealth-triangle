import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useToast } from "../../context/ToastContext.jsx";

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertCircle,
  info: Info,
};

const STYLES = {
  success: "border-emerald-200 bg-white text-[#172B4D] border-l-4 border-l-[#16A34A]",
  error: "border-red-200 bg-white text-[#172B4D] border-l-4 border-l-[#DC2626]",
  warning: "border-amber-200 bg-white text-[#172B4D] border-l-4 border-l-[#F59E0B]",
  info: "border-sky-200 bg-white text-[#172B4D] border-l-4 border-l-[#2563EB]",
};

const ICON_COLORS = {
  success: "text-[#16A34A]",
  error: "text-[#DC2626]",
  warning: "text-[#F59E0B]",
  info: "text-[#2563EB]",
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
      <div className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5">
        {toasts.map((toast) => {
          const Icon = ICONS[toast.type] || Info;
          return (
            <div
              key={toast.id}
              className={`animate-fade-in-up flex items-start gap-3 rounded-2xl border p-4 shadow-[0_12px_32px_-8px_rgba(16,42,67,0.18)] ${STYLES[toast.type] || STYLES.info}`}
              role="status"
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_COLORS[toast.type] || ICON_COLORS.info}`} />
              <div className="flex-1 text-xs">
                {toast.title && <p className="font-bold text-[#102A43]">{toast.title}</p>}
                {toast.message && <p className="mt-0.5 leading-relaxed text-[#64748B]">{toast.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#102A43]"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
      );
}
