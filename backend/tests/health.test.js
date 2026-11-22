import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";

import { createApp } from "../src/app.js";

describe("Smart Health Triage Backend — Health & Phase Stubs", () => {
  process.env.NODE_ENV = "test";
  const app = createApp({
    disableRateLimit: true,
    checkMlHealthFn: async () => ({
      status: "ok",
      url: "http://mock-ml:8000",
      model_loaded: false,
      phase_status: "Phase 1 Skeleton",
    }),
  });

  it("GET /api/health returns live service status and database/ML metadata", async () => {
    const res = await request(app).get("/api/health").expect(200);
    assert.equal(res.body.status, "ok");
    assert.ok(res.body.dependencies.database.status);
    assert.equal(res.body.dependencies.ml_service.status, "ok");
  });

  it("Planned Phase 3+ routes honestly return 501 Not Implemented", async () => {
    const res = await request(app).post("/api/triage/sessions").send({}).expect(501);
    assert.equal(res.body.code, "NOT_IMPLEMENTED");
    assert.equal(res.body.target_phase, 3);
  });

  it("Unknown routes return 404 JSON error", async () => {
    const res = await request(app).get("/api/does-not-exist").expect(404);
    assert.equal(res.body.error, "Route not found");
  });
});
