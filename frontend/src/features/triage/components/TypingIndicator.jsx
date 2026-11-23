import React from "react";
import { Bot } from "lucide-react";

export default function TypingIndicator() {
  return (
    <div
      data-testid="typing-indicator"
      aria-live="polite"
      className="flex items-start gap-2.5 animate-fade-in"
    >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#102A43] to-[#2563EB] text-white shadow-2xs">
          <Bot className="h-4 w-4" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#2563EB] [animation-delay:-0.3s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#0D9488] [animation-delay:-0.15s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#2563EB]" />
          <span className="sr-only">Assistant is typing…</span>
        </div>
      </div>
      );
}
