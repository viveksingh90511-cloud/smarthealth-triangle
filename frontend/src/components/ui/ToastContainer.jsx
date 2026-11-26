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
  success: "border-emerald-200/90 bg-white/95 text-[#172B4D] border-l-4 border-l-[#16A34A]",
  error: "border-red-200/90 bg-white/95 text-[#172B4D] border-l-4 border-l-[#DC2626]",
  warning: "border-amber-200/90 bg-white/95 text-[#172B4D] border-l-4 border-l-[#F59E0B]",
  info: "border-indigo-200/90 bg-white/95 text-[#172B4D] border-l-4 border-l-[#4F46E5]",
};

const ICON_BGS = {
  success: "bg-emerald-50 text-[#16A34A]",
  error: "bg-red-50 text-[#DC2626]",
  warning: "bg-amber-50 text-[#F59E0B]",
  info: "bg-indigo-50 text-[#4F46E5]",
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
            className={`animate-scale-in flex items-start gap-3 rounded-2xl border p-4 backdrop-blur-xl shadow-[0_16px_40px_-10px_rgba(6,13,30,0.22)] ${STYLES[toast.type] || STYLES.info}`}
            role="status"
          >
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${ICON_BGS[toast.type] || ICON_BGS.info}`}
            >
              <Icon className="h-4 w-4" />
            </span>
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
