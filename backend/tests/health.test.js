import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";

import { createApp } from "../src/app.js";

  describe("Smart Health Triage Backend — Health & Auth Guards", () => {
    process.env.NODE_ENV = "test";
    const app = createApp({
      disableRateLimit: true,
      checkMlHealthFn: async () => ({
        status: "ok",
        url: "http://mock-ml:8000",
        model_loaded: true,
        ocr_ready: true,
        phase_status: "ML Service Active",
      }),
    });

    it("GET /api/health returns live service status and database/ML metadata", async () => {
      const res = await request(app).get("/api/health").expect(200);
      assert.equal(res.body.status, "ok");
      assert.ok(res.body.dependencies.database.status);
      assert.equal(res.body.dependencies.ml_service.status, "ok");
      assert.equal(res.body.dependencies.ml_service.model_loaded, true);
      assert.equal(typeof res.body.dependencies.email.configured, "boolean");
      assert.ok(["gmail-smtp", "brevo-http", "none"].includes(res.body.dependencies.email.provider));
    });

      it("Protected domain routes enforce Bearer JWT authentication (401 when unauthenticated)", async () => {
        await request(app).post("/api/triage/sessions").send({}).expect(401);
        await request(app).get("/api/appointments").expect(401);
        await request(app).get("/api/reports").expect(401);
        await request(app).get("/api/admin/stats").expect(401);
      });

      it("Unknown routes return 404 JSON error", async () => {
        const res = await request(app).get("/api/does-not-exist").expect(404);
        assert.equal(res.body.error, "Route not found");
      });
    });
