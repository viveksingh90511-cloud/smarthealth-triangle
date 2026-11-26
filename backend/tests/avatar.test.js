import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";

import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../src/models/User.model.js";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/smart-health-triage-avatar-test";

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const VALID_WEBP = Buffer.concat([
  Buffer.from("RIFF", "ascii"),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from("WEBP", "ascii"),
  Buffer.from("VP8 ", "ascii"),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
]);

async function listAvatarFiles() {
  const dir = path.resolve(process.cwd(), env.uploadDir, "avatars");
  try {
    return await fs.readdir(dir);
  } catch {
    return [];
  }
}

describe("Smart Health Triage — Profile Photo Upload, Security & Persistence (/api/users/*/avatar)", () => {
  let app;
  let userA;
  let userB;
  let tokenA;
  let tokenB;
  const createdFiles = new Set();
  let baselineFiles = new Set();

  before(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await User.syncIndexes();

    baselineFiles = new Set(await listAvatarFiles());

    const passwordHash = await bcrypt.hash("AvatarTest@123", 4);
    userA = await User.create({
      name: "Ananya Verma",
      email: "avatar.usera@gmail.com",
      normalizedEmail: "avatar.usera@gmail.com",
      phone: "+919444400001",
      normalizedPhone: "+919444400001",
      passwordHash,
      role: USER_ROLES.PATIENT,
      emailVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });

    userB = await User.create({
      name: "Rohit Mehta",
      email: "avatar.userb@gmail.com",
      normalizedEmail: "avatar.userb@gmail.com",
      phone: "+919444400002",
      normalizedPhone: "+919444400002",
      passwordHash,
      role: USER_ROLES.DOCTOR,
      emailVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });

    app = createApp();

    const loginA = await request(app)
      .post("/api/auth/login")
      .send({ email: "avatar.usera@gmail.com", password: "AvatarTest@123" })
      .expect(200);
    tokenA = loginA.body.accessToken;

    const loginB = await request(app)
      .post("/api/auth/login")
      .send({ email: "avatar.userb@gmail.com", password: "AvatarTest@123" })
      .expect(200);
    tokenB = loginB.body.accessToken;
  });

  after(async () => {
    const dir = path.resolve(process.cwd(), env.uploadDir, "avatars");
    const currentFiles = await listAvatarFiles();
    for (const file of currentFiles) {
      if (!baselineFiles.has(file) || createdFiles.has(file)) {
        await fs.unlink(path.join(dir, file)).catch(() => { });
      }
    }
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("rejects unauthenticated requests to upload, fetch, or delete profile photo with 401", async () => {
    await request(app)
      .post("/api/users/me/avatar")
      .attach("avatar", VALID_PNG, { filename: "pic.png", contentType: "image/png" })
      .expect(401);

    await request(app).get("/api/users/me/avatar").expect(401);
    await request(app).delete("/api/users/me/avatar").expect(401);
  });

  it("rejects executable, SVG, and disguised image uploads with 400", async () => {
    const exeRes = await request(app)
      .post("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("avatar", Buffer.from("MZ-executable-payload"), {
        filename: "malware.exe",
        contentType: "application/x-msdownload",
      })
      .expect(400);
    assert.equal(exeRes.body.code, "INVALID_FILE_TYPE");

    const svgRes = await request(app)
      .post("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("avatar", Buffer.from("<svg><script>alert(1)</script></svg>"), {
        filename: "avatar.svg",
        contentType: "image/svg+xml",
      })
      .expect(400);
    assert.equal(svgRes.body.code, "INVALID_FILE_TYPE");

    const disguisedPng = await request(app)
      .post("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("avatar", Buffer.from("MZnot-actually-a-png"), {
        filename: "disguised.png",
        contentType: "image/png",
      })
      .expect(400);
    assert.equal(disguisedPng.body.code, "INVALID_FILE_SIGNATURE");
  });

  it("rejects oversized profile photo exceeding 5 MB with 413 FILE_TOO_LARGE", async () => {
    const tooLarge = Buffer.concat([VALID_JPG, Buffer.alloc(5 * 1024 * 1024 + 64, 0xaa)]);
    const res = await request(app)
      .post("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("avatar", tooLarge, { filename: "huge.jpg", contentType: "image/jpeg" })
      .expect(413);
    assert.equal(res.body.code, "FILE_TOO_LARGE");
  });

  it("uploads PNG avatar, hides internal filename, and streams bytes with cross-origin headers", async () => {
    const uploadRes = await request(app)
      .post("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("avatar", VALID_PNG, { filename: "profile.png", contentType: "image/png" })
      .expect(200);

    assert.match(uploadRes.body.profilePhotoUrl, /^\/api\/users\/me\/avatar\?v=\d+$/);
    assert.equal(uploadRes.body.user.profilePhotoUrl, uploadRes.body.profilePhotoUrl);
    assert.equal(uploadRes.body.user.profilePhotoFile, undefined);

    const dbUser = await User.findById(userA._id).select("+profilePhotoFile");
    assert.ok(dbUser.profilePhotoFile);
    assert.match(dbUser.profilePhotoFile, /^[0-9a-f-]+\.png$/i);
    createdFiles.add(dbUser.profilePhotoFile);

    const fetchRes = await request(app)
      .get("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);

    assert.equal(fetchRes.headers["content-type"], "image/png");
    assert.equal(fetchRes.headers["cross-origin-resource-policy"], "cross-origin");
    assert.deepEqual(fetchRes.body, VALID_PNG);
  });

  it("replaces previous avatar cleanly with WEBP and JPEG without leaving orphan files", async () => {
    const beforeDoc = await User.findById(userA._id).select("+profilePhotoFile");
    const firstFile = beforeDoc.profilePhotoFile;
    assert.ok(firstFile);

    const webpRes = await request(app)
      .post("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("avatar", VALID_WEBP, { filename: "crop.webp", contentType: "image/webp" })
      .expect(200);
    assert.equal(webpRes.body.user.profilePhotoMimeType, "image/webp");

    const midDoc = await User.findById(userA._id).select("+profilePhotoFile");
    const secondFile = midDoc.profilePhotoFile;
    assert.notEqual(secondFile, firstFile);
    assert.match(secondFile, /\.webp$/);
    createdFiles.add(secondFile);

    const avatarsDir = path.resolve(process.cwd(), env.uploadDir, "avatars");
    const firstExists = await fs
      .access(path.join(avatarsDir, firstFile))
      .then(() => true)
      .catch(() => false);
    assert.equal(firstExists, false);

    await request(app)
      .post("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("avatar", VALID_JPG, { filename: "final.jpg", contentType: "image/jpeg" })
      .expect(200);

    const finalDoc = await User.findById(userA._id).select("+profilePhotoFile");
    assert.match(finalDoc.profilePhotoFile, /\.jpg$/);
    createdFiles.add(finalDoc.profilePhotoFile);

    const secondExists = await fs
      .access(path.join(avatarsDir, secondFile))
      .then(() => true)
      .catch(() => false);
    assert.equal(secondExists, false);
  });

  it("blocks cross-user avatar access and modification with 403 FORBIDDEN", async () => {
    const crossGet = await request(app)
      .get(`/api/users/${String(userA._id)}/avatar`)
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(403);
    assert.equal(crossGet.body.code, "FORBIDDEN");

    const crossPost = await request(app)
      .post(`/api/users/${String(userA._id)}/avatar`)
      .set("Authorization", `Bearer ${tokenB}`)
      .attach("avatar", VALID_PNG, { filename: "hijack.png", contentType: "image/png" })
      .expect(403);
    assert.equal(crossPost.body.code, "FORBIDDEN");

    const crossDelete = await request(app)
      .delete(`/api/users/${String(userA._id)}/avatar`)
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(403);
    assert.equal(crossDelete.body.code, "FORBIDDEN");

    // User B still has no avatar of their own
    await request(app)
      .get("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(404);
  });

  it("persists uploaded profile photo across logout and re-login", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/logout").expect(200);

    const reloginRes = await agent
      .post("/api/auth/login")
      .send({ email: "avatar.usera@gmail.com", password: "AvatarTest@123" })
      .expect(200);

    assert.match(reloginRes.body.user.profilePhotoUrl, /^\/api\/users\/me\/avatar\?v=\d+$/);
    assert.equal(reloginRes.body.user.profilePhotoFile, undefined);

    const avatarRes = await request(app)
      .get("/api/users/me/avatar")
      .set("Authorization", `Bearer ${reloginRes.body.accessToken}`)
      .expect(200);
    assert.equal(avatarRes.headers["content-type"], "image/jpeg");
    assert.deepEqual(avatarRes.body, VALID_JPG);
  });

  it("deletes own profile photo, removes disk file, and returns 404 thereafter", async () => {
    const beforeDoc = await User.findById(userA._id).select("+profilePhotoFile");
    const fileToDelete = beforeDoc.profilePhotoFile;
    assert.ok(fileToDelete);

    const delRes = await request(app)
      .delete("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(200);

    assert.equal(delRes.body.user.profilePhotoUrl, "");

    const avatarsDir = path.resolve(process.cwd(), env.uploadDir, "avatars");
    const stillExists = await fs
      .access(path.join(avatarsDir, fileToDelete))
      .then(() => true)
      .catch(() => false);
    assert.equal(stillExists, false);

    await request(app)
      .get("/api/users/me/avatar")
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(404);
  });
});

