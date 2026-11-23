import React, { useState } from "react";
import { Send, ShieldCheck, Sparkles } from "lucide-react";
import Button from "../../../components/ui/Button.jsx";

const SUGGESTED_EXAMPLES = [
  { label: "Headache", prompt: "I have a headache since yesterday" },
  { label: "Fever", prompt: "Mujhe kal se fever aa raha hai" },
  { label: "Stomach pain", prompt: "Mere pet me dard h" },
  { label: "Cough", prompt: "I have dry cough for 3 days" },
  { label: "Weakness", prompt: "Mujhe bhot thakan aur weakness feel ho rahi hai" },
  { label: "Breathing problem", prompt: "I am having difficulty breathing" },
];

  export default function ChatComposer({ onSend, isTyping, isEmergency, isLiveApi = false }) {
    const [value, setValue] = useState("");
    const inputDisabled = isTyping || isEmergency;
    const submitDisabled = inputDisabled || !value.trim();

    const handleSubmit = (e) => {
        e.preventDefault();
        if (submitDisabled) return;
        const accepted = onSend(value);
        if (accepted) {
          setValue("");
        }
      };

              return (
              <form
                onSubmit={handleSubmit}
                className="space-y-2.5 rounded-b-2xl border-t border-slate-200/80 bg-white p-3.5 sm:p-4"
              >
                {!isEmergency && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#64748B]">
                      <Sparkles className="h-3 w-3 text-[#2563EB]" />
                      Examples:
                    </span>
                      {
                        SUGGESTED_EXAMPLES.map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            disabled={inputDisabled}
                            onClick={() => setValue(item.prompt)}
                            className="shrink-0 rounded-full border border-slate-200 bg-[#F5F8FC] px-2.5 py-1 text-[11px] font-semibold text-[#172B4D] transition hover:border-[#2563EB]/40 hover:bg-[#E0F2FE]/60 disabled:opacity-50"
                          >
                            {item.label}
                          </button>
                        ))
                      }
        </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Message"
                    maxLength={1000}
                    disabled={inputDisabled}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder={
                      isEmergency
                        ? "Triage paused due to emergency advisory"
                        : "Type naturally in English, Hindi, or Hinglish (e.g., 'pet me dard h', 'sir dukh rha kal se')..."
                    }
                    className="flex-1 rounded-xl border border-slate-300 bg-[#F5F8FC] px-3.5 py-2.5 text-sm text-[#172B4D] placeholder:text-slate-400 transition focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#2563EB]/15 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                  <Button type="submit" aria-label="Send message" disabled={submitDisabled} className="shrink-0 px-4 py-2.5">
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">Send</span>
                  </Button>
                </div>

              <p className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                {isLiveApi
                  ? "Screened by Independent Emergency Safety Engine · Gemini NLU + Validated ML Prediction"
                  : "Every message is checked by Phase 1 mock safety rules."}
              </p>
            </form>
          );
}
