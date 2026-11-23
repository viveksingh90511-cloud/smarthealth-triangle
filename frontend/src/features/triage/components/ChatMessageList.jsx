import React, { useEffect, useRef } from "react";
import { Bot, ShieldAlert, Stethoscope, User } from "lucide-react";
import { Badge } from "../../../components/ui/Badge.jsx";
import { STAGE_LABELS } from "../engine/constants.js";
import TypingIndicator from "./TypingIndicator.jsx";

export default function ChatMessageList({ messages, isTyping }) {
  const scrollContainerRef = useRef(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      if (typeof el.scrollTo === "function") {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [messages.length, isTyping]);

  return (
    <div
      ref={scrollContainerRef}
      data-testid="chat-message-list"
      className="flex-1 space-y-4 overflow-y-auto bg-[#F5F8FC] p-4 sm:p-5"
    >
      {messages.map((msg) => {
        const isPatient = msg.sender === "PATIENT";
        const isSystem = msg.sender === "SYSTEM";
        const stageLabel = msg.meta?.stage ? STAGE_LABELS[msg.meta.stage] || msg.meta.stage : "";
        const structured = msg.meta?.structuredData || null;
        const specRec = structured?.specialist_recommendation || null;

        return (
          <div
            key={msg.id}
            className={`animate-fade-in-up flex items-start gap-2.5 ${isPatient ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-xs ${isPatient
                  ? "bg-gradient-to-br from-[#0D9488] to-[#0F766E] text-white"
                  : isSystem
                      ? "bg-[#DC2626] text-white"
                      : "bg-gradient-to-br from-[#102A43] to-[#2563EB] text-white"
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

              <div className={`max-w-[85%] space-y-1.5 sm:max-w-[78%] ${isPatient ? "text-right" : ""}`}>
                <div
                  className={`inline-block rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed ${isPatient
                      ? "rounded-tr-sm bg-gradient-to-r from-[#2563EB] to-[#0D9488] text-white shadow-sm"
                      : isSystem
                          ? "rounded-tl-sm border border-red-300 bg-red-50 font-semibold text-red-900 shadow-2xs"
                          : "rounded-tl-sm border border-slate-200/90 bg-white text-[#172B4D] shadow-xs"
                    }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {!isPatient && specRec && (
                    <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/80 px-3 py-1.5 text-xs font-semibold text-[#102A43]">
                      <Stethoscope className="h-3.5 w-3.5 text-[#0D9488]" />
                      Suggested Specialist: {specRec}
                    </div>
                  )}
                </div>

                    < div className="flex flex-wrap items-center gap-1.5 px-1 text-[11px] font-medium text-[#64748B]">
                  <span>
                    {isPatient
                      ? `You · ${msg.timestamp}`
                      : isSystem
                        ? `Safety Engine · ${msg.timestamp}`
                : `${msg.meta?.engine === "live-api" ? "Gemini Triage AI" : "Mock engine"}${
                  stageLabel ? ` · ${stageLabel}` : ""
                } · ${msg.timestamp}`}
              </span>
              {!isPatient && structured?.language && (
                <Badge tone="sky" className="py-0 text-[10px] capitalize">
                  {structured.language}
                </Badge>
              )}
              {!isPatient && msg.meta?.aiMeta?.mlUsed && (
                <Badge tone="emerald" className="py-0 text-[10px]">
                  ML Evaluated
                </Badge>
              )}
            </div>
          </div>
          </div>
        );
      })}

  { isTyping && <TypingIndicator />}
    </div >
  );
}
