import { Router } from "express";
import { getDatabaseStatus } from "../config/db.js";
import { checkMlHealth } from "../services/ml/mlClient.service.js";
import { getEmailProviderStatus } from "../services/notifications/email.service.js";

export function createHealthRouter({ checkMlHealthFn = checkMlHealth } = {}) {
  const router = Router();

  router.get("/", async (_req, res) => {
    const mlHealth = await checkMlHealthFn();
    res.json({
      status: "ok",
      service: "smart-health-triage-backend",
      phase: 14,
      timestamp: new Date().toISOString(),
      dependencies: {
        database: getDatabaseStatus(),
        ml_service: mlHealth,
        email: getEmailProviderStatus(),
      },
    });
  });

  return router;
}
