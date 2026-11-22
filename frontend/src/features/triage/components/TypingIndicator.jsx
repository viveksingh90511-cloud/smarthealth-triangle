import React from "react";

export default function TypingIndicator() {
  return (
    <div
      data-testid="typing-indicator"
      aria-live="polite"
      className="flex items-center gap-2.5"
    >
      <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500 [animation-delay:-0.3s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500 [animation-delay:-0.15s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500" />
        <span className="sr-only">Assistant is typing…</span>
      </div>
    </div>
  );
}
