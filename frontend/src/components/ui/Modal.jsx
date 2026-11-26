import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  const isTest = import.meta.env.MODE === "test";
  const reduceMotion = useReducedMotion() || isTest;

  const dialogCard = (
    <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-[0_24px_64px_-12px_rgba(6,13,30,0.45)] backdrop-blur-xl">
      <span
        aria-hidden="true"
        className="block h-1 w-full bg-gradient-to-r from-[#4F46E5] via-[#06B6D4] to-[#0D9488]"
      />
      <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
        <div>
          <h3 className="text-base font-bold text-[#102A43]">{title}</h3>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{description}</p>
          )}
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

      <div className="flex justify-end gap-2.5 border-t border-slate-100 bg-[#F4F7FC]/80 px-6 py-3.5">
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
  );

  // Synchronous unmount in Vitest so modal close assertions resolve immediately
  if (isTest) {
    if (!open) return null;
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#060D1E]/65 p-4 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
      >
        {dialogCard}
      </div>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060D1E]/70 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-md"
          >
            {dialogCard}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
