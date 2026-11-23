import mongoose from "mongoose";

const conversationMessageSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TriageSession",
      required: true,
    },
    turnNumber: { type: Number, required: true },
    sender: {
      type: String,
      enum: ["PATIENT", "ASSISTANT", "SYSTEM"],
      required: true,
    },
    text: { type: String, required: true, trim: true },
    stage: { type: String, default: "" },
    kind: {
      type: String,
      enum: ["QUESTION", "CLARIFY", "ACK", "INFO", "SUMMARY", "EMERGENCY"],
      default: "INFO",
    },
    extractedEntities: { type: mongoose.Schema.Types.Mixed, default: {} },
    structuredData: { type: mongoose.Schema.Types.Mixed, default: null },
    aiMeta: { type: mongoose.Schema.Types.Mixed, default: null },
    safetyScanResult: {
      triggered: { type: Boolean, default: false },
      rules: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },
  },
  { timestamps: true }
);

conversationMessageSchema.index({ sessionId: 1, turnNumber: 1 });

export const ConversationMessage =
  mongoose.models.ConversationMessage ||
  mongoose.model("ConversationMessage", conversationMessageSchema);
