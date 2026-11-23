import mongoose from "mongoose";
import { Appointment } from "../models/Appointment.model.js";
import { ConversationMessage } from "../models/ConversationMessage.model.js";
import { DoctorProfile } from "../models/DoctorProfile.model.js";
import { MedicalDocument } from "../models/MedicalDocument.model.js";
import { TriageResult } from "../models/TriageResult.model.js";
import { SESSION_STATUS, TRIAGE_STAGES, TriageSession } from "../models/TriageSession.model.js";
import { USER_ROLES } from "../models/User.model.js";
import { analyzeTriageTurnWithGemini, extractStructuredEntitiesWithLlm, generateMlExplanationWithGemini, generateTriageAssessmentWithLlm } from "../services/ai/geminiService.js";
import { getMlMetrics, getMlModelInfo, predictSymptoms } from "../services/ml/mlClient.service.js";
import { processTurn } from "../services/triage/conversationEngine.service.js";
import { evaluateTriageDecision } from "../services/triage/decisionEngine.service.js";
import { processConversationalChatTurn } from "../services/triage/geminiTriageOrchestrator.service.js";
import { SYMPTOMS } from "../services/triage/lexicon.js";

const CANONICAL_VOCAB_HINT = SYMPTOMS.map((s) => s.key);

  async function saveDecisionResult(session, decisionPayload) {
    const existing = await TriageResult.findOne({ sessionId: session._id });
    let resultDoc;
    if (existing) {
      Object.assign(existing, decisionPayload);
      resultDoc = await existing.save();
    } else {
      resultDoc = await TriageResult.create(decisionPayload);
    }
    session.resultId = resultDoc._id;
    await session.save();
    return resultDoc;
  }

  async function finalizeAndPersistResult(session, predictFn, llmAssessFn) {
    const decisionPayload = await evaluateTriageDecision({
      session,
      predictSymptomsFn: predictFn,
      generateLlmAssessmentFn: llmAssessFn,
    });
    return saveDecisionResult(session, decisionPayload);
  }

  export function createTriageController({
    predictSymptomsFn = predictSymptoms,
    extractEntitiesFn = extractStructuredEntitiesWithLlm,
    generateLlmAssessmentFn = generateTriageAssessmentWithLlm,
    chatWithGeminiFn = analyzeTriageTurnWithGemini,
    explainMlWithGeminiFn = generateMlExplanationWithGemini,
    getMlModelInfoFn = getMlModelInfo,
    getMlMetricsFn = getMlMetrics,
  } = {}) {
    return {
      async createSession(req, res, next) {
        try {
          const { language = "hi-en", chiefComplaint = "" } = req.body || {};
          const normalizedLang = language === "en" ? "en" : "hi-en";

          const session = await TriageSession.create({
            patientId: req.user._id,
            language: normalizedLang,
            status: SESSION_STATUS.ACTIVE,
            stage: TRIAGE_STAGES.INITIAL_COMPLAINT,
            currentQuestion: {
              id: "chief_complaint",
              text: "What is bothering you today?",
              expectedAnswerType: "FREE_TEXT_COMPLAINT",
            },
          });

          const introMsg = await ConversationMessage.create({
            sessionId: session._id,
            turnNumber: 1,
            sender: "ASSISTANT",
            text: "Hello! I'm the Smart Health Triage assistant (English, Hindi & Hinglish). Every message is checked by our independent emergency safety engine first. What is bothering you today?",
            stage: TRIAGE_STAGES.INITIAL_COMPLAINT,
            kind: "QUESTION",
          });

          let resultDoc = null;
          if (typeof chiefComplaint === "string" && chiefComplaint.trim().length >= 3) {
            const trimmed = chiefComplaint.trim();
            const llmEnt = await extractEntitiesFn({
              message: trimmed,
              activeQuestion: session.currentQuestion.text,
              canonicalVocabularyHint: CANONICAL_VOCAB_HINT,
            });
            const transition = processTurn(session, trimmed, llmEnt);

            await ConversationMessage.create({
              sessionId: session._id,
              turnNumber: 2,
              sender: "PATIENT",
              text: trimmed,
              stage: session.stage,
              kind: "INFO",
              extractedEntities: transition.extractedEntities,
              safetyScanResult: {
                triggered: transition.emergency,
                rules: transition.safetyHits,
              },
            });

            session.stage = transition.stage;
            session.status = transition.status;
            session.chiefComplaint = transition.chiefComplaint;
            session.currentQuestion = transition.currentQuestion;
            session.structuredState = transition.structuredState;
            session.turnCount = 1;
            await session.save();

            await ConversationMessage.create({
              sessionId: session._id,
              turnNumber: 3,
              sender: transition.reply.sender,
              text: transition.reply.text,
              stage: transition.stage,
              kind: transition.reply.kind,
            });

            if (transition.completed || transition.emergency) {
              resultDoc = await finalizeAndPersistResult(session, predictSymptomsFn, generateLlmAssessmentFn);
            }
          }

          const messages = await ConversationMessage.find({ sessionId: session._id }).sort({ turnNumber: 1 });
          return res.status(201).json({
            session,
            messages: messages.length ? messages : [introMsg],
            result: resultDoc,
          });
        } catch (err) {
          return next(err);
        }
      },

      async sendMessage(req, res, next) {
        try {
          const { id } = req.params;
          const { message } = req.body || {};

          if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "Invalid triage session ID.", code: "INVALID_ID" });
          }
          if (typeof message !== "string" || !message.trim()) {
            return res.status(400).json({ error: "Message text is required.", code: "VALIDATION_ERROR" });
          }

          const session = await TriageSession.findById(id);
          if (!session) {
            return res.status(404).json({ error: "Triage session not found.", code: "NOT_FOUND" });
          }
          if (String(session.patientId) !== String(req.user._id)) {
            return res.status(403).json({ error: "Access denied to this triage session.", code: "FORBIDDEN" });
          }

          const trimmed = message.trim();
          const llmEnt = await extractEntitiesFn({
            message: trimmed,
            activeQuestion: session.currentQuestion?.text,
            canonicalVocabularyHint: CANONICAL_VOCAB_HINT,
          });
          const transition = processTurn(session, trimmed, llmEnt);

          const existingCount = await ConversationMessage.countDocuments({ sessionId: session._id });

          await ConversationMessage.create({
            sessionId: session._id,
            turnNumber: existingCount + 1,
            sender: "PATIENT",
            text: trimmed,
            stage: session.stage,
            kind: "INFO",
            extractedEntities: transition.extractedEntities,
            safetyScanResult: {
              triggered: transition.emergency,
              rules: transition.safetyHits,
            },
          });

          session.stage = transition.stage;
          session.status = transition.status;
          session.chiefComplaint = transition.chiefComplaint;
          session.currentQuestion = transition.currentQuestion;
          session.structuredState = transition.structuredState;
          session.turnCount += 1;
          await session.save();

          const replyDoc = await ConversationMessage.create({
            sessionId: session._id,
            turnNumber: existingCount + 2,
            sender: transition.reply.sender,
            text: transition.reply.text,
            stage: transition.stage,
            kind: transition.reply.kind,
          });

          let resultDoc = null;
          if (transition.completed || transition.emergency) {
            resultDoc = await finalizeAndPersistResult(session, predictSymptomsFn, generateLlmAssessmentFn);
          }

          const messages = await ConversationMessage.find({ sessionId: session._id }).sort({ turnNumber: 1 });
          return res.json({
            session,
            reply: replyDoc,
            messages,
            emergency: transition.emergency,
            completed: transition.completed,
            result: resultDoc,
          });
        } catch (err) {
          return next(err);
        }
      },

      async completeSession(req, res, next) {
        try {
          const { id } = req.params;
          if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "Invalid triage session ID.", code: "INVALID_ID" });
          }
          const session = await TriageSession.findById(id);
          if (!session) {
            return res.status(404).json({ error: "Triage session not found.", code: "NOT_FOUND" });
          }
          if (String(session.patientId) !== String(req.user._id)) {
            return res.status(403).json({ error: "Access denied.", code: "FORBIDDEN" });
          }

          if (session.status !== SESSION_STATUS.EMERGENCY_ESCALATED) {
            session.status = SESSION_STATUS.COMPLETED;
            session.stage = TRIAGE_STAGES.COMPLETED;
          }
          const resultDoc = await finalizeAndPersistResult(session, predictSymptomsFn, generateLlmAssessmentFn);
          return res.json({ session, result: resultDoc });
        } catch (err) {
          return next(err);
        }
      },

      async listMySessions(req, res, next) {
        try {
          const sessions = await TriageSession.find({ patientId: req.user._id })
            .sort({ createdAt: -1 })
            .populate("resultId")
            .lean();

          return res.json({ sessions });
        } catch (err) {
          return next(err);
        }
      },

      async getSessionById(req, res, next) {
        try {
          const { id } = req.params;
          if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "Invalid session ID.", code: "INVALID_ID" });
          }
          const session = await TriageSession.findById(id)
            .populate("patientId", "name email phone")
            .populate("resultId")
            .lean();

          if (!session) {
            return res.status(404).json({ error: "Triage session not found.", code: "NOT_FOUND" });
          }

          const isOwner = String(session.patientId?._id || session.patientId) === String(req.user._id);
          let isAuthorizedDoctor = false;

          if (req.user.role === USER_ROLES.DOCTOR) {
            const appointment = await Appointment.findOne({
              doctorUserId: req.user._id,
              patientId: session.patientId?._id || session.patientId,
            });
            isAuthorizedDoctor = Boolean(appointment);
          }

          const isAdmin = req.user.role === USER_ROLES.ADMIN;
          if (!isOwner && !isAuthorizedDoctor && !isAdmin) {
            return res.status(403).json({
              error: "You are not authorized to inspect this patient's triage summary.",
              code: "FORBIDDEN",
            });
          }

          const messages = await ConversationMessage.find({ sessionId: session._id })
            .sort({ turnNumber: 1 })
            .lean();

          const patientDocs = await MedicalDocument.find({
            patientId: session.patientId?._id || session.patientId,
          })
            .sort({ createdAt: -1 })
            .lean();

          return res.json({
            session,
            result: session.resultId || null,
            messages,
            medicalDocuments: patientDocs,
          });
        } catch (err) {
          return next(err);
        }
      },

      async getResultById(req, res, next) {
        try {
          const { id } = req.params;
          if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "Invalid result ID.", code: "INVALID_ID" });
          }

          // Allow lookup by either TriageResult._id or TriageSession._id
          let result = await TriageResult.findById(id).lean();
          if (!result) {
            result = await TriageResult.findOne({ sessionId: id }).lean();
          }
          if (!result) {
            return res.status(404).json({ error: "Triage result not found.", code: "NOT_FOUND" });
          }

          const isOwner = String(result.patientId) === String(req.user._id);
          let isAuthorizedDoctor = false;
          if (req.user.role === USER_ROLES.DOCTOR) {
            const apt = await Appointment.findOne({
              doctorUserId: req.user._id,
              patientId: result.patientId,
            });
            isAuthorizedDoctor = Boolean(apt);
          }

          if (!isOwner && !isAuthorizedDoctor && req.user.role !== USER_ROLES.ADMIN) {
            return res.status(403).json({ error: "Access denied.", code: "FORBIDDEN" });
          }

          return res.json({ result });
        } catch (err) {
          return next(err);
        }
      },

      async verifySummaryByDoctor(req, res, next) {
        try {
          const { id } = req.params;
          const { doctorVerified = true, clinicianEditedSummary } = req.body || {};
          if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "Invalid result ID.", code: "INVALID_ID" });
          }

          const result = (await TriageResult.findById(id)) || (await TriageResult.findOne({ sessionId: id }));
          if (!result) {
            return res.status(404).json({ error: "Triage result not found.", code: "NOT_FOUND" });
          }

          const doctorProfile = await DoctorProfile.findOne({ userId: req.user._id });
          const linkedApt = await Appointment.findOne({
            doctorUserId: req.user._id,
            patientId: result.patientId,
          });
          if (!doctorProfile || !linkedApt) {
            return res.status(403).json({
              error: "Only a doctor assigned to this patient's appointment can verify their triage summary.",
              code: "FORBIDDEN",
            });
          }

          result.aiSummary.doctorVerified = Boolean(doctorVerified);
          result.aiSummary.verifiedByDoctorId = doctorVerified ? req.user._id : null;
          result.aiSummary.verifiedAt = doctorVerified ? new Date() : null;
          if (typeof clinicianEditedSummary === "string") {
            result.aiSummary.clinicianEditedSummary = clinicianEditedSummary.trim();
          }
          await result.save();

          return res.json({
            message: doctorVerified ? "AI triage summary marked clinician-verified." : "Verification removed.",
            result,
          });
        } catch (err) {
          return next(err);
        }
      },

      async getMlInfo(_req, res, next) {
        try {
          const info = await getMlModelInfoFn();
          return res.json(info);
        } catch (err) {
          return next(err);
        }
      },

      async getMlMetrics(_req, res, next) {
        try {
          const metrics = await getMlMetricsFn();
          return res.json(metrics);
        } catch (err) {
          return next(err);
        }
      },

      async chat(req, res, next) {
        try {
          const { message, conversationId, language } = req.body || {};
          if (typeof message !== "string" || !message.trim()) {
            return res.status(400).json({ error: "Message text is required.", code: "VALIDATION_ERROR" });
          }
          const trimmed = message.trim();
          if (trimmed.length > 1000) {
            return res.status(400).json({ error: "Message cannot exceed 1000 characters.", code: "VALIDATION_ERROR" });
          }

          let session = null;
          if (conversationId) {
            if (!mongoose.Types.ObjectId.isValid(conversationId)) {
              return res.status(400).json({ error: "Invalid conversation ID.", code: "INVALID_ID" });
            }
            session = await TriageSession.findById(conversationId);
            if (!session) {
              return res.status(404).json({ error: "Conversation not found.", code: "NOT_FOUND" });
            }
            if (String(session.patientId) !== String(req.user._id)) {
              return res.status(403).json({ error: "Access denied to this conversation.", code: "FORBIDDEN" });
            }
          } else {
            session = await TriageSession.create({
              patientId: req.user._id,
              language: typeof language === "string" && language.trim() ? language.trim().toLowerCase() : "hi-en",
              conversationMode: "GEMINI_CONVERSATIONAL",
              status: SESSION_STATUS.ACTIVE,
              stage: TRIAGE_STAGES.INITIAL_COMPLAINT,
              title: trimmed.slice(0, 64),
            });
          }

          const historyMessages = await ConversationMessage.find({ sessionId: session._id })
            .sort({ turnNumber: 1 })
            .lean();

          const turnResult = await processConversationalChatTurn({
            session,
            historyMessages,
            rawMessage: trimmed,
            chatWithGeminiFn,
            explainMlWithGeminiFn,
            predictSymptomsFn,
            generateLlmAssessmentFn,
          });

          const baseCount = historyMessages.length;
          await ConversationMessage.create({
            sessionId: session._id,
            turnNumber: baseCount + 1,
            sender: "PATIENT",
            text: trimmed,
            stage: session.stage,
            kind: "INFO",
            extractedEntities: turnResult.structured?.symptoms || [],
            safetyScanResult: {
              triggered: turnResult.emergency,
              rules: turnResult.safetyHits || [],
            },
          });

          session.stage = turnResult.stage;
          session.status = turnResult.status;
          session.conversationMode = "GEMINI_CONVERSATIONAL";
          session.chiefComplaint = turnResult.chiefComplaint || session.chiefComplaint;
          if (!session.title && turnResult.chiefComplaint) {
            session.title = String(turnResult.chiefComplaint).slice(0, 64);
          }
          session.memory = turnResult.memory;
          session.structuredState = turnResult.structuredState;
          session.turnCount = (session.turnCount || 0) + 1;
          await session.save();

          const replyDoc = await ConversationMessage.create({
            sessionId: session._id,
            turnNumber: baseCount + 2,
            sender: turnResult.reply.sender,
            text: turnResult.reply.text,
            stage: turnResult.stage,
            kind: turnResult.reply.kind,
            structuredData: turnResult.structured,
            aiMeta: {
              provider: turnResult.aiProvider,
              mode: turnResult.aiMode,
              mlUsed: turnResult.mlUsed,
            },
          });

          let resultDoc = null;
          if (turnResult.decisionPayload && (turnResult.mlUsed || turnResult.emergency)) {
            resultDoc = await saveDecisionResult(session, turnResult.decisionPayload);
          }

          const messages = await ConversationMessage.find({ sessionId: session._id }).sort({ turnNumber: 1 }).lean();

          return res.json({
            conversationId: String(session._id),
            session,
            reply: replyDoc,
            messages,
            structured: turnResult.structured,
            memory: turnResult.memory,
            aiProvider: turnResult.aiProvider,
            aiMode: turnResult.aiMode,
            mlUsed: turnResult.mlUsed,
            emergency: turnResult.emergency,
            completed: turnResult.completed,
            result: resultDoc,
          });
        } catch (err) {
          return next(err);
        }
      },

      async getHistory(req, res, next) {
        try {
          const sessions = await TriageSession.find({ patientId: req.user._id })
            .sort({ updatedAt: -1 })
            .populate("resultId")
            .lean();

          const sessionIds = sessions.map((s) => s._id);
          const lastMsgs = sessionIds.length
            ? await ConversationMessage.aggregate([
              { $match: { sessionId: { $in: sessionIds } } },
              { $sort: { turnNumber: -1 } },
              {
                $group: {
                  _id: "$sessionId",
                  lastMessage: { $first: "$text" },
                  lastSender: { $first: "$sender" },
                  messageCount: { $sum: 1 },
                },
              },
            ])
            : [];
          const msgMap = Object.fromEntries(lastMsgs.map((m) => [String(m._id), m]));

          const conversations = sessions.map((s) => {
            const meta = msgMap[String(s._id)] || { lastMessage: "", messageCount: 0 };
            return {
              conversationId: String(s._id),
              _id: s._id,
              title: s.title || s.chiefComplaint || "Symptom Consultation",
              status: s.status,
              conversationMode: s.conversationMode || "STRUCTURED_FLOW",
              language: s.memory?.detectedLanguage || s.language || "hi-en",
              urgency: s.resultId?.finalUrgency || String(s.memory?.urgency || "routine").toUpperCase(),
              symptoms: (s.memory?.symptoms || []).map((x) => x.name),
              recommendedSpecialization: s.resultId?.recommendedSpecialization || s.memory?.specialistRecommendation || null,
              resultId: s.resultId?._id || s.resultId || null,
              messageCount: meta.messageCount,
              lastMessage: meta.lastMessage,
              createdAt: s.createdAt,
              updatedAt: s.updatedAt,
            };
          });

          return res.json({ conversations, sessions });
        } catch (err) {
          return next(err);
        }
      },

      async deleteHistory(req, res, next) {
        try {
          const { conversationId } = req.params;
          if (!mongoose.Types.ObjectId.isValid(conversationId)) {
            return res.status(400).json({ error: "Invalid conversation ID.", code: "INVALID_ID" });
          }

          const session = await TriageSession.findById(conversationId);
          if (!session) {
            return res.status(404).json({ error: "Conversation not found.", code: "NOT_FOUND" });
          }
          if (String(session.patientId) !== String(req.user._id)) {
            return res.status(403).json({ error: "Access denied to delete this conversation.", code: "FORBIDDEN" });
          }

          await ConversationMessage.deleteMany({ sessionId: session._id });
          await TriageResult.deleteMany({ sessionId: session._id });
          await session.deleteOne();

          return res.json({
            message: "Conversation history cleared.",
            conversationId: String(conversationId),
          });
        } catch (err) {
          return next(err);
        }
      },
    };
  }
