import React from "react";
import { History, MessageSquarePlus, Trash2 } from "lucide-react";
import { Badge } from "../../../components/ui/Badge.jsx";
import Button from "../../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../../components/ui/Card.jsx";

export default function ConversationHistorySidebar({
  conversations = [],
  activeConversationId = null,
  loading = false,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
}) {
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-1.5 text-sm">
            <History className="h-4 w-4 text-[#0D9488]" />
            Chat History
          </span>
        }
        subtitle="Saved multi-turn conversations"
        action={
          <Button type="button" size="sm" variant="outline" onClick={onNewConversation}>
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New Chat
          </Button>
        }
      />
      <CardContent className="max-h-64 space-y-2 overflow-y-auto p-3.5">
        {loading ? (
          <p className="text-xs text-[#64748B]">Loading conversations...</p>
        ) : conversations.length === 0 ? (
          <p className="text-xs text-[#64748B]">No previous conversations yet. Start typing below.</p>
        ) : (
          conversations.map((item) => {
            const id = item.conversationId || item._id;
            const isActive = id === activeConversationId;
            return (
              <div
                key={id}
                className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs transition ${
                  isActive
                    ? "border-[#0D9488] bg-teal-50/70"
                    : "border-slate-200 bg-white hover:bg-[#F5F8FC]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation?.(id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate font-bold text-[#102A43]">{item.title || "Symptom Consultation"}</p>
                  {item.lastMessage && (
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B]">{item.lastMessage}</p>
                  )}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {item.urgency && (
                      <Badge
                        tone={
                          item.urgency === "EMERGENCY"
                            ? "red"
                            : item.urgency === "URGENT"
                            ? "amber"
                            : "sky"
                        }
                      >
                        {item.urgency}
                      </Badge>
                    )}
                    {item.recommendedSpecialization && (
                      <Badge tone="teal">{item.recommendedSpecialization}</Badge>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Delete conversation ${item.title || id}`}
                  onClick={() => onDeleteConversation?.(id)}
                  className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
