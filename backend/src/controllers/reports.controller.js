import { createOcrController } from "./ocr.controller.js";

  export function createReportsController({ extractOcrFn, analyzeOcrFn, confirmOcrFn } = {}) {
    const ocrController = createOcrController({ extractOcrFn, analyzeOcrFn, confirmOcrFn });

    return {
      uploadReport: ocrController.uploadReport,
      listReports: ocrController.getHistory,
      verifyReport: ocrController.confirmReport,
      deleteReport: ocrController.deleteReport,
    };
  }
