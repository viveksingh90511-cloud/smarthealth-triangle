import React, { useEffect, useRef } from "react";
import { Bot, ShieldAlert, User } from "lucide-react";
import { STAGE_LABELS } from "../engine/constants.js";
import TypingIndicator from "./TypingIndicator.jsx";

export default function ChatMessageList({ messages, isTyping }) {
  const scrollContainerRef = useRef(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, isTyping]);

  return (
    <div
      ref={scrollContainerRef}
      data-testid="chat-message-list"
      className="flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-4"
    >
      {messages.map((msg) => {
        const isPatient = msg.sender === "PATIENT";
        const isSystem = msg.sender === "SYSTEM";
        const stageLabel = msg.meta?.stage ? STAGE_LABELS[msg.meta.stage] || msg.meta.stage : "";

        return (
          <div
            key={msg.id}
            className={`flex items-start gap-2.5 ${isPatient ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                isPatient
                  ? "bg-teal-600 text-white"
                  : isSystem
                    ? "bg-red-600 text-white"
                    : "bg-sky-100 text-sky-700"
              }`}
            >
              {isPatient ? (
                <User className="h-4 w-4" />
              ) : isSystem ? (
                <ShieldAlert className="h-4 w-4" />
              ) : (
                <Bot className="h-4 w-4" />
              )}
            </div>

            <div className={`max-w-[82%] space-y-1 ${isPatient ? "text-right" : ""}`}>
              <div
                className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  isPatient
                    ? "bg-teal-600 text-white"
                    : isSystem
                      ? "border border-red-300 bg-red-50 font-medium text-red-900"
                      : "border border-slate-200 bg-white text-slate-800 shadow-2xs"
                }`}
              >
                {msg.text}
              </div>
              <p className="text-[11px] font-medium text-slate-400">
                {isPatient
                  ? `You · ${msg.timestamp}`
                  : isSystem
                    ? `Safety Engine · ${msg.timestamp}`
                    : `${msg.meta?.engine === "live-api" ? "Triage Assistant" : "Mock engine"}${stageLabel ? ` · ${stageLabel}` : ""} · ${msg.timestamp}`}
              </p>
            </div>
          </div>
        );
      })}

      {isTyping && <TypingIndicator />}
    </div>
  );
}
