/**
 * Conversation engine adapter.
 *
 * Phase 1 exposes the deterministic local mock engine (`mockTriageEngine`).
 * Phase 3 swaps this adapter to call the Express + Gemini API + Backend Safety Engine
 * behind the same method contract without rewriting UI components.
 */

import { ENGINE_INFO } from "./constants.js";
import {
  appendAssistantMessages,
  createInitialState,
  processPatientMessage,
} from "./mockTriageEngine.js";
import {
  getQuestionChecklist,
  getSafetySummary,
  getStageProgress,
} from "./selectors.js";

export const triageEngine = {
  info: ENGINE_INFO,
  createInitialState,
  processPatientMessage,
  appendAssistantMessages,
  getStageProgress,
  getQuestionChecklist,
  getSafetySummary,
};

export * from "./constants.js";
export {
  appendAssistantMessages,
  createInitialState,
  getQuestionChecklist,
  getSafetySummary,
  getStageProgress,
  processPatientMessage,
};
