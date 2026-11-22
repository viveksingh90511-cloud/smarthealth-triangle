import React, { useState } from "react";
import { Send } from "lucide-react";
import Button from "../../../components/ui/Button.jsx";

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
      className="border-t border-slate-200 bg-white p-3 space-y-1.5"
    >
      <div className="flex items-center gap-2">
        <input
          type="text"
          aria-label="Message"
          maxLength={500}
          disabled={inputDisabled}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={
            isEmergency
              ? "Triage paused due to emergency advisory"
              : "Describe your symptoms or answer in English, Hindi or Hinglish..."
          }
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
        />
        <Button type="submit" aria-label="Send message" disabled={submitDisabled}>
          <Send className="h-4 w-4" />
          Send
        </Button>
      </div>
      <p className="text-[11px] text-slate-500">
        {isLiveApi
          ? "Every message is screened first by the backend Emergency Safety Engine."
          : "Every message is checked by Phase 1 mock safety rules."}
      </p>
    </form>
  );
}
