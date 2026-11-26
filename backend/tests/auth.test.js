import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";

import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { OTP_PURPOSES, OtpVerification } from "../src/models/OtpVerification.model.js";
import { RefreshToken } from "../src/models/RefreshToken.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../src/models/User.model.js";
import { getRefreshCookieOptions } from "../src/services/auth/token.service.js";
import { getEmailProviderStatus, sendOtpEmail } from "../src/services/notifications/email.service.js";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/smart-health-triage-auth-test";

describe("Smart Health Triage — Complete Authentication System (Gmail OTP)", () => {
  const sentEmails = [];
  let app;

  before(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await User.syncIndexes();
    await OtpVerification.syncIndexes();
    await RefreshToken.syncIndexes();

    app = createApp({
      disableRateLimit: true,
      sendEmailFn: async (payload) => {
        sentEmails.push(payload);
        return { mode: "test-spy", configured: true, provider: "test-smtp" };
      },
    });
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("Scenarios 1–3 & Admin block: validates inputs, blocks public ADMIN, registers user with hashed password & hashed OTP", async () => {
    // 2. Invalid Gmail
    const badEmail = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Aarav Sharma",
        email: "not-a-valid-email",
        phone: "+919876543210",
        password: "Password@123",
        confirmPassword: "Password@123",
        acceptTerms: true,
      })
      .expect(400);
    assert.equal(badEmail.body.code, "VALIDATION_ERROR");

    // 3. Invalid optional mobile number (missing country code) still rejected when provided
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

    // 1. Valid Gmail-only registration (no phone required)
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

    assert.equal(reg.body.nextStep, "VERIFY_EMAIL");
    assert.equal(reg.body.user.emailVerified, false);
    assert.equal(reg.body.user.accountStatus, ACCOUNT_STATUS.PENDING_VERIFICATION);
    assert.equal(reg.body.user.passwordHash, undefined);

    // 6. Email OTP dispatched & stored ONLY as hash (never plaintext)
    assert.equal(sentEmails.length, 1);
    assert.match(sentEmails[0].otp, /^\d{6}$/);

    const dbUser = await User.findOne({ normalizedEmail: "aarav.test@gmail.com" }).select("+passwordHash");
    assert.ok(dbUser);
    assert.notEqual(dbUser.passwordHash, "Password@123");
    assert.equal(await bcrypt.compare("Password@123", dbUser.passwordHash), true);

    const dbOtp = await OtpVerification.findOne({
      userId: dbUser._id,
      purpose: OTP_PURPOSES.EMAIL_VERIFICATION,
    });
    assert.ok(dbOtp);
    assert.notEqual(dbOtp.otpHash, sentEmails[0].otp);
    assert.equal(dbOtp.otpHash.includes(sentEmails[0].otp), false);

    // 4. Duplicate Gmail rejected
    const dupEmail = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Duplicate User",
        email: "aarav.test@gmail.com",
        phone: "+919876500099",
        password: "Password@123",
        confirmPassword: "Password@123",
        acceptTerms: true,
      })
      .expect(409);
    assert.equal(dupEmail.body.code, "DUPLICATE_EMAIL");
  });

  it("Scenarios 7–10 & 15: handles wrong OTP, expired OTP, resend cooldown, email verify, no OTP reuse, and blocks unverified login", async () => {
    const email = "aarav.test@gmail.com";

    // 15a. Login blocked while email is unverified
    const unverifiedLogin = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "Password@123" })
      .expect(403);
    assert.equal(unverifiedLogin.body.code, "EMAIL_NOT_VERIFIED");

    // 8. Wrong email OTP increments attempts
    const wrongOtpRes = await request(app)
      .post("/api/auth/verify-email-otp")
      .send({ email, otp: "000000" })
      .expect(400);
    assert.equal(wrongOtpRes.body.code, "OTP_INVALID");
    assert.equal(wrongOtpRes.body.remainingAttempts, 4);

    // 9. Expired OTP rejected
    const user = await User.findOne({ normalizedEmail: email });
    await OtpVerification.updateMany(
      { userId: user._id, purpose: OTP_PURPOSES.EMAIL_VERIFICATION },
      { $set: { expiresAt: new Date(Date.now() - 10_000) } }
    );
    const expiredRes = await request(app)
      .post("/api/auth/verify-email-otp")
      .send({ email, otp: sentEmails[0].otp })
      .expect(400);
    assert.equal(expiredRes.body.code, "OTP_EXPIRED");

    // 10a. Resend OTP enforces cooldown immediately
    const cooldownRes = await request(app)
      .post("/api/auth/send-email-otp")
      .send({ email })
      .expect(429);
    assert.equal(cooldownRes.body.code, "OTP_COOLDOWN");

    // 10b. Once cooldown elapsed, resend succeeds and issues fresh OTP
    await OtpVerification.updateMany(
      { userId: user._id, purpose: OTP_PURPOSES.EMAIL_VERIFICATION },
      { $set: { lastSentAt: new Date(Date.now() - 120_000) } }
    );
    await request(app).post("/api/auth/send-email-otp").send({ email }).expect(200);
    assert.equal(sentEmails.length, 2);
    const freshEmailOtp = sentEmails[1].otp;

    // 7. Verify correct email OTP -> immediately activates account
    const verifyEmail = await request(app)
      .post("/api/auth/verify-email-otp")
      .send({ email, otp: freshEmailOtp })
      .expect(200);
    assert.equal(verifyEmail.body.emailVerified, true);
    assert.equal(verifyEmail.body.accountStatus, ACCOUNT_STATUS.ACTIVE);
    assert.equal(verifyEmail.body.nextStep, "LOGIN");

    // Verify OTP cannot be reused
    await request(app)
      .post("/api/auth/verify-email-otp")
      .send({ email, otp: freshEmailOtp })
      .expect(400);
  });

  it("Mobile OTP endpoints are removed and return 404; Gmail-verified user can sign in directly", async () => {
    const email = "aarav.test@gmail.com";

    await request(app).post("/api/auth/send-phone-otp").send({ email }).expect(404);
    await request(app).post("/api/auth/verify-phone-otp").send({ email, otp: "123456" }).expect(404);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "Password@123" })
      .expect(200);
    assert.ok(loginRes.body.accessToken);
  });

  it("Scenarios 13, 14, 21, 23: login, wrong password, /me protection, refresh rotation, replay detection & logout", async () => {
    const email = "aarav.test@gmail.com";

    // 21. Protected endpoint without token -> 401
    await request(app).get("/api/auth/me").expect(401);

    // 14. Incorrect password -> 401
    await request(app)
      .post("/api/auth/login")
      .send({ email, password: "WrongPassword@999" })
      .expect(401);

    // 13. Valid login -> accessToken + HttpOnly refresh cookie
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

    // /me succeeds with Bearer token
    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);
    assert.equal(meRes.body.user.normalizedEmail, email);
    assert.equal(meRes.body.user.passwordHash, undefined);

    // 23a. Refresh rotates token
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

    // 23b. Replaying old rotated refresh token triggers family revocation
    const replayRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [firstCookiePair])
      .expect(401);
    assert.equal(replayRes.body.code, "REFRESH_TOKEN_REUSED");

    // Even the replacement token from that compromised family is now revoked
    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [secondCookiePair])
      .expect(401);

    // 23c. Fresh login + logout revokes refresh token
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

  it("Scenarios 16–20: forgot password (generic response), verify reset OTP, reset password, invalidate old password & sessions", async () => {
    const email = "aarav.test@gmail.com";

    // Login first to obtain an existing session that must be invalidated by password reset
    const preResetLogin = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "Password@123" })
      .expect(200);
    const oldAccessToken = preResetLogin.body.accessToken;
    const oldCookie = (preResetLogin.headers["set-cookie"] || [])
      .find((c) => c.startsWith("sht_refresh_token="))
      .split(";")[0];

    // 16. Generic response for unregistered email vs registered email
    const unknownRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "nobody.here@gmail.com" })
      .expect(200);

    const knownRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email })
      .expect(200);

    assert.equal(unknownRes.body.message, knownRes.body.message);
    assert.equal(sentEmails.length, 3);
    const resetOtp = sentEmails[2].otp;

    // 17. Verify password-reset OTP -> single-use resetToken
    const verifyReset = await request(app)
      .post("/api/auth/verify-reset-otp")
      .send({ email, otp: resetOtp })
      .expect(200);
    assert.equal(verifyReset.body.verified, true);
    assert.ok(verifyReset.body.resetToken);

    // OTP cannot be reused
    await request(app)
      .post("/api/auth/verify-reset-otp")
      .send({ email, otp: resetOtp })
      .expect(400);

    // 18. Reset password
    await request(app)
      .post("/api/auth/reset-password")
      .send({
        email,
        resetToken: verifyReset.body.resetToken,
        newPassword: "NewPassword@456",
        confirmNewPassword: "NewPassword@456",
      })
      .expect(200);

    // Reset token cannot be reused
    await request(app)
      .post("/api/auth/reset-password")
      .send({
        email,
        resetToken: verifyReset.body.resetToken,
        newPassword: "AnotherPassword@789",
        confirmNewPassword: "AnotherPassword@789",
      })
      .expect(400);

    // Pre-reset access token and refresh cookie are invalidated
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${oldAccessToken}`)
      .expect(401);
    await request(app).post("/api/auth/refresh").set("Cookie", [oldCookie]).expect(401);

    // 20. Old password no longer works
    await request(app)
      .post("/api/auth/login")
      .send({ email, password: "Password@123" })
      .expect(401);

    // 19. Login with new password succeeds
    const newLogin = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "NewPassword@456" })
      .expect(200);
    assert.ok(newLogin.body.accessToken);
  });

  it("Scenario 22: enforces PATIENT, DOCTOR, and ADMIN role authorization on backend routes", async () => {
    const createActiveUser = async (email, phone, role) => {
      const passwordHash = await bcrypt.hash("RolePass@123", 4);
      await User.create({
        name: `${role} User`,
        email,
        normalizedEmail: email,
        phone,
        normalizedPhone: phone,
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

    const patientToken = await createActiveUser("rbac.patient@gmail.com", "+919000000001", USER_ROLES.PATIENT);
    const doctorToken = await createActiveUser("rbac.doctor@gmail.com", "+919000000002", USER_ROLES.DOCTOR);
    const adminToken = await createActiveUser("rbac.admin@gmail.com", "+919000000003", USER_ROLES.ADMIN);

    await request(app).get("/api/auth/roles/patient").set("Authorization", `Bearer ${patientToken}`).expect(200);
    await request(app).get("/api/auth/roles/doctor").set("Authorization", `Bearer ${patientToken}`).expect(403);
    await request(app).get("/api/auth/roles/admin").set("Authorization", `Bearer ${patientToken}`).expect(403);

    await request(app).get("/api/auth/roles/doctor").set("Authorization", `Bearer ${doctorToken}`).expect(200);
    await request(app).get("/api/auth/roles/admin").set("Authorization", `Bearer ${doctorToken}`).expect(403);

    await request(app).get("/api/auth/roles/admin").set("Authorization", `Bearer ${adminToken}`).expect(200);
    await request(app).get("/api/admin/stats").set("Authorization", `Bearer ${patientToken}`).expect(403);
  });

  it("Rate limiting & brute-force protection: enforces IP rate limit (429) on OTP send", async () => {
    const rateLimitedApp = createApp({
      disableRateLimit: false,
      sendEmailFn: async () => ({ mode: "test-spy", configured: true }),
    });

    // forgotPasswordLimiter allows 5 requests per 15 minutes; 6th returns 429
    for (let i = 0; i < 5; i += 1) {
      await request(rateLimitedApp)
        .post("/api/auth/forgot-password")
        .send({ email: `ratelimit${i}@gmail.com` })
        .expect(200);
    }
    const blocked = await request(rateLimitedApp)
      .post("/api/auth/forgot-password")
      .send({ email: "ratelimit6@gmail.com" })
      .expect(429);
    assert.equal(blocked.body.code, "RATE_LIMIT_EXCEEDED");
  });

  it("Production guard: refuses to simulate Email OTP delivery when credentials are missing", async () => {
    const prevProd = env.isProduction;
    const prevEmailUser = env.emailUser;
    const prevAppPassword = env.emailAppPassword;
    const prevBrevoKey = env.brevoApiKey;
    try {
      env.isProduction = true;
      env.emailUser = "";
      env.emailAppPassword = "";
      env.brevoApiKey = "";

      assert.deepEqual(getEmailProviderStatus(), { configured: false, provider: "none" });

      await assert.rejects(
        () => sendOtpEmail({ to: "test@gmail.com", recipientName: "Test", otp: "123456", purpose: "EMAIL_VERIFICATION" }),
        (err) => err.statusCode === 503 && err.code === "EMAIL_PROVIDER_NOT_CONFIGURED"
      );
    } finally {
      env.isProduction = prevProd;
      env.emailUser = prevEmailUser;
      env.emailAppPassword = prevAppPassword;
      env.brevoApiKey = prevBrevoKey;
    }
  });

  it("Free Gmail OTP provider & cross-origin cookie support: supports Brevo free HTTP fallback and COOKIE_SAME_SITE=none", async () => {
    const prevProvider = env.emailProvider;
    const prevEmailUser = env.emailUser;
    const prevEmailFrom = env.emailFrom;
    const prevAppPassword = env.emailAppPassword;
    const prevBrevoKey = env.brevoApiKey;
    const prevSameSite = env.cookieSameSite;

    try {
      env.emailProvider = "auto";
      env.emailUser = "sender@gmail.com";
      env.emailFrom = "Smart Health Triage <sender@gmail.com>";
      env.emailAppPassword = "";
      env.brevoApiKey = "xkeysib-test-free-key";

      assert.deepEqual(getEmailProviderStatus(), { configured: true, provider: "brevo-http" });

      let capturedHeaders = null;
      const result = await sendOtpEmail({
        to: "patient@gmail.com",
        recipientName: "Patient",
        otp: "654321",
        purpose: "EMAIL_VERIFICATION",
        fetchFn: async (_url, opts) => {
          capturedHeaders = opts.headers;
          return {
            ok: true,
            json: async () => ({ messageId: "<brevo-msg-123>" }),
          };
        },
      });

      assert.equal(capturedHeaders["api-key"], "xkeysib-test-free-key");
      assert.equal(result.mode, "live");
      assert.equal(result.provider, "brevo-http");
      assert.equal(result.messageId, "<brevo-msg-123>");

      env.cookieSameSite = "none";
      const cookieOpts = getRefreshCookieOptions(60_000);
      assert.equal(cookieOpts.sameSite, "none");
      assert.equal(cookieOpts.secure, true);
    } finally {
      env.emailProvider = prevProvider;
      env.emailUser = prevEmailUser;
      env.emailFrom = prevEmailFrom;
      env.emailAppPassword = prevAppPassword;
      env.brevoApiKey = prevBrevoKey;
      env.cookieSameSite = prevSameSite;
    }
  });
});
