import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";

import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { RefreshToken } from "../src/models/RefreshToken.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../src/models/User.model.js";
import { getRefreshCookieOptions } from "../src/services/auth/token.service.js";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/smart-health-triage-auth-test";

describe("Smart Health Triage — Authentication System (Direct Register & Login)", () => {
  let app;

  before(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await User.syncIndexes();
    await RefreshToken.syncIndexes();

    app = createApp({ disableRateLimit: true });
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("Validates inputs, blocks public ADMIN, activates account immediately without OTP, and rejects duplicates", async () => {
    // Invalid Gmail
    const badEmail = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Aarav Sharma",
        email: "not-a-valid-email",
        password: "Password@123",
        confirmPassword: "Password@123",
        acceptTerms: true,
      })
      .expect(400);
    assert.equal(badEmail.body.code, "VALIDATION_ERROR");

    // Invalid optional mobile number when supplied
    const badPhone = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Aarav Sharma",
        email: "aarav@gmail.com",
        phone: "9876543210",
        password: "Password@123",
        confirmPassword: "Password@123",
        acceptTerms: true,
      })
      .expect(400);
    assert.equal(badPhone.body.code, "VALIDATION_ERROR");

    // Public ADMIN registration blocked
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Fake Admin",
        email: "fakeadmin@gmail.com",
        password: "Password@123",
        confirmPassword: "Password@123",
        acceptTerms: true,
        role: "ADMIN",
      })
      .expect(403);

    // Valid registration activates account immediately
    const reg = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Aarav Sharma",
        email: "Aarav.Test@Gmail.com",
        password: "Password@123",
        confirmPassword: "Password@123",
        acceptTerms: true,
        role: "PATIENT",
      })
      .expect(201);

    assert.equal(reg.body.nextStep, "LOGIN");
    assert.equal(reg.body.user.emailVerified, true);
    assert.equal(reg.body.user.accountStatus, ACCOUNT_STATUS.ACTIVE);
    assert.equal(reg.body.user.passwordHash, undefined);

    const dbUser = await User.findOne({ normalizedEmail: "aarav.test@gmail.com" }).select("+passwordHash");
    assert.ok(dbUser);
    assert.notEqual(dbUser.passwordHash, "Password@123");
    assert.equal(await bcrypt.compare("Password@123", dbUser.passwordHash), true);

    // Duplicate Gmail rejected without mentioning OTP
    const dupEmail = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Duplicate User",
        email: "aarav.test@gmail.com",
        password: "Password@123",
        confirmPassword: "Password@123",
        acceptTerms: true,
      })
      .expect(409);
    assert.equal(dupEmail.body.code, "DUPLICATE_EMAIL");
    assert.equal(/otp/i.test(dupEmail.body.error), false);
  });

  it("All removed OTP and password-reset OTP endpoints return 404; registered user signs in directly", async () => {
    const email = "aarav.test@gmail.com";

    await request(app).post("/api/auth/send-email-otp").send({ email }).expect(404);
    await request(app).post("/api/auth/verify-email-otp").send({ email, otp: "123456" }).expect(404);
    await request(app).post("/api/auth/send-phone-otp").send({ email }).expect(404);
    await request(app).post("/api/auth/verify-phone-otp").send({ email, otp: "123456" }).expect(404);
    await request(app).post("/api/auth/forgot-password").send({ email }).expect(404);
    await request(app).post("/api/auth/verify-reset-otp").send({ email, otp: "123456" }).expect(404);
    await request(app)
      .post("/api/auth/reset-password")
      .send({ email, resetToken: "abc", newPassword: "NewPassword@456", confirmNewPassword: "NewPassword@456" })
      .expect(404);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "Password@123" })
      .expect(200);
    assert.ok(loginRes.body.accessToken);
  });

  it("Login, wrong password, /me protection, refresh rotation, replay detection & logout", async () => {
    const email = "aarav.test@gmail.com";

    await request(app).get("/api/auth/me").expect(401);

    await request(app)
      .post("/api/auth/login")
      .send({ email, password: "WrongPassword@999" })
      .expect(401);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "Password@123", rememberMe: true })
      .expect(200);

    const accessToken = loginRes.body.accessToken;
    const rawCookies = loginRes.headers["set-cookie"] || [];
    const cookieHeader = rawCookies.find((c) => c.startsWith("sht_refresh_token="));
    assert.ok(accessToken);
    assert.ok(cookieHeader);
    assert.ok(cookieHeader.includes("HttpOnly"));

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
    assert.equal(meRes.body.user.normalizedEmail, email);
    assert.equal(meRes.body.user.passwordHash, undefined);

    // Refresh rotates token
    const firstCookiePair = cookieHeader.split(";")[0];
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [firstCookiePair])
      .expect(200);
    assert.ok(refreshRes.body.accessToken);
    const secondCookieHeader = (refreshRes.headers["set-cookie"] || []).find((c) =>
      c.startsWith("sht_refresh_token=")
    );
    const secondCookiePair = secondCookieHeader.split(";")[0];
    assert.notEqual(secondCookiePair, firstCookiePair);

    // Replaying old rotated refresh token triggers family revocation
    const replayRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [firstCookiePair])
      .expect(401);
    assert.equal(replayRes.body.code, "REFRESH_TOKEN_REUSED");

    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [secondCookiePair])
      .expect(401);

    // Logout revokes refresh token
    const login2 = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "Password@123" })
      .expect(200);
    const cookie2 = (login2.headers["set-cookie"] || [])
      .find((c) => c.startsWith("sht_refresh_token="))
      .split(";")[0];

    await request(app).post("/api/auth/logout").set("Cookie", [cookie2]).expect(200);
    await request(app).post("/api/auth/refresh").set("Cookie", [cookie2]).expect(401);
  });

  it("Enforces PATIENT, DOCTOR, and ADMIN role authorization on backend routes", async () => {
    const createActiveUser = async (email, role) => {
      const passwordHash = await bcrypt.hash("RolePass@123", 4);
      await User.create({
        name: `${role} User`,
        email,
        normalizedEmail: email,
        passwordHash,
        role,
        emailVerified: true,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        termsAcceptedAt: new Date(),
      });
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email, password: "RolePass@123" })
        .expect(200);
      return res.body.accessToken;
    };

    const patientToken = await createActiveUser("rbac.patient@gmail.com", USER_ROLES.PATIENT);
    const doctorToken = await createActiveUser("rbac.doctor@gmail.com", USER_ROLES.DOCTOR);
    const adminToken = await createActiveUser("rbac.admin@gmail.com", USER_ROLES.ADMIN);

    await request(app).get("/api/auth/roles/patient").set("Authorization", `Bearer ${patientToken}`).expect(200);
    await request(app).get("/api/auth/roles/doctor").set("Authorization", `Bearer ${patientToken}`).expect(403);
    await request(app).get("/api/auth/roles/admin").set("Authorization", `Bearer ${patientToken}`).expect(403);

    await request(app).get("/api/auth/roles/doctor").set("Authorization", `Bearer ${doctorToken}`).expect(200);
    await request(app).get("/api/auth/roles/admin").set("Authorization", `Bearer ${doctorToken}`).expect(403);

    await request(app).get("/api/auth/roles/admin").set("Authorization", `Bearer ${adminToken}`).expect(200);
    await request(app).get("/api/admin/stats").set("Authorization", `Bearer ${patientToken}`).expect(403);
  });

  it("Rate limiting & cross-origin cookie support: enforces 429 on /login and supports COOKIE_SAME_SITE=none", async () => {
    const rateLimitedApp = createApp({ disableRateLimit: false });

    // loginLimiter allows 10 requests per 15 minutes; 11th returns 429
    for (let i = 0; i < 10; i += 1) {
      await request(rateLimitedApp)
        .post("/api/auth/login")
        .send({ email: `ratelimit${i}@gmail.com`, password: "WrongPassword@123" })
        .expect(401);
    }
    const blocked = await request(rateLimitedApp)
      .post("/api/auth/login")
      .send({ email: "ratelimit11@gmail.com", password: "WrongPassword@123" })
      .expect(429);
    assert.equal(blocked.body.code, "RATE_LIMIT_EXCEEDED");

    const prevSameSite = env.cookieSameSite;
    try {
      env.cookieSameSite = "none";
      const cookieOpts = getRefreshCookieOptions(60_000);
      assert.equal(cookieOpts.sameSite, "none");
      assert.equal(cookieOpts.secure, true);
    } finally {
      env.cookieSameSite = prevSameSite;
    }
  });
});
