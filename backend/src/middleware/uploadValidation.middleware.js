import path from "node:path";
import multer from "multer";
import { env } from "../config/env.js";

export const ALLOWED_UPLOAD_MIMES = new Set(["application/pdf", "image/png", "image/jpeg", "image/jpg"]);
export const ALLOWED_UPLOAD_EXTS = new Set([".pdf", ".png", ".jpg", ".jpeg"]);

export const ALLOWED_AVATAR_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
export const ALLOWED_AVATAR_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
export const MAX_AVATAR_BYTES = Math.min(env.maxUploadBytes || 5 * 1024 * 1024, 5 * 1024 * 1024);

const PDF_MAGIC = Buffer.from("%PDF-");
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();
    if (!ALLOWED_UPLOAD_MIMES.has(mime) && !ALLOWED_UPLOAD_EXTS.has(ext)) {
      const err = new Error("Unsupported file type. Upload PDF, PNG, or JPG files only.");
      err.statusCode = 400;
      err.code = "INVALID_FILE_TYPE";
      return cb(err);
    }
    if (mime && !ALLOWED_UPLOAD_MIMES.has(mime)) {
      const err = new Error("Unsupported MIME type. Upload PDF, PNG, or JPG files only.");
      err.statusCode = 400;
      err.code = "INVALID_FILE_TYPE";
      return cb(err);
    }
    return cb(null, true);
  },
});

export function inspectMagicBytes(buffer, filename = "", mimeType = "") {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { valid: false, code: "EMPTY_FILE", error: "Uploaded medical document is empty." };
  }

  const ext = path.extname(filename).toLowerCase();
  const mime = mimeType.toLowerCase();
  const expectPdf = mime === "application/pdf" || ext === ".pdf";
  const expectPng = mime === "image/png" || ext === ".png";
  const expectJpg = mime === "image/jpeg" || mime === "image/jpg" || ext === ".jpg" || ext === ".jpeg";

  if (expectPdf) {
    const head = buffer.subarray(0, Math.min(1024, buffer.length));
    if (!head.includes(PDF_MAGIC)) {
      return { valid: false, code: "INVALID_FILE_SIGNATURE", error: "Corrupted or disguised PDF file signature." };
    }
    return { valid: true, safeExt: ".pdf", normalizedMime: "application/pdf" };
  }

  if (expectPng) {
    if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_MAGIC)) {
      return { valid: false, code: "INVALID_FILE_SIGNATURE", error: "Corrupted or disguised PNG file signature." };
    }
    return { valid: true, safeExt: ".png", normalizedMime: "image/png" };
  }

  if (expectJpg) {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { valid: false, code: "INVALID_FILE_SIGNATURE", error: "Corrupted or disguised JPEG file signature." };
    }
    return { valid: true, safeExt: ext === ".jpeg" ? ".jpeg" : ".jpg", normalizedMime: "image/jpeg" };
  }

  return { valid: false, code: "INVALID_FILE_TYPE", error: "Unsupported file format." };
}

export function validateMedicalFileUpload(req, res, next) {
  memoryUpload.single("file")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          error: "File exceeds the 5 MB upload limit.",
          code: "FILE_TOO_LARGE",
        });
      }
      return next(err);
    }

    if (!req.file) {
      return res.status(400).json({
        error: "Please attach a PDF, PNG, or JPG medical report.",
        code: "FILE_REQUIRED",
      });
    }

    const sig = inspectMagicBytes(req.file.buffer, req.file.originalname, req.file.mimetype);
    if (!sig.valid) {
      return res.status(400).json({ error: sig.error, code: sig.code });
    }

    req.validatedUpload = sig;
    return next();
  });
}

const avatarMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();
    if (!mime || !ALLOWED_AVATAR_MIMES.has(mime) || (ext && !ALLOWED_AVATAR_EXTS.has(ext))) {
      const err = new Error("Unsupported file type. Upload JPG, JPEG, PNG, or WEBP images only.");
      err.statusCode = 400;
      err.code = "INVALID_FILE_TYPE";
      return cb(err);
    }
    return cb(null, true);
  },
});

export function inspectAvatarMagicBytes(buffer, filename = "", mimeType = "") {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { valid: false, code: "EMPTY_FILE", error: "Uploaded profile photo is empty." };
  }

  const ext = path.extname(filename).toLowerCase();
  const mime = String(mimeType || "").toLowerCase();

  if (!ALLOWED_AVATAR_MIMES.has(mime) || (ext && !ALLOWED_AVATAR_EXTS.has(ext))) {
    return {
      valid: false,
      code: "INVALID_FILE_TYPE",
      error: "Unsupported file type. Upload JPG, JPEG, PNG, or WEBP images only.",
    };
  }

  const isJpg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_MAGIC);
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";

  if ((mime === "image/jpeg" || mime === "image/jpg") && isJpg) {
    return { valid: true, safeExt: ext === ".jpeg" ? ".jpeg" : ".jpg", normalizedMime: "image/jpeg" };
  }
  if (mime === "image/png" && isPng) {
    return { valid: true, safeExt: ".png", normalizedMime: "image/png" };
  }
  if (mime === "image/webp" && isWebp) {
    return { valid: true, safeExt: ".webp", normalizedMime: "image/webp" };
  }

  return {
    valid: false,
    code: "INVALID_FILE_SIGNATURE",
    error: "Corrupted, disguised, or unsupported image file.",
  };
}

export function validateAvatarUpload(req, res, next) {
  avatarMemoryUpload.single("avatar")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          error: "Profile photo exceeds the 5 MB upload limit.",
          code: "FILE_TOO_LARGE",
        });
      }
      return next(err);
    }

    if (!req.file) {
      return res.status(400).json({
        error: "Please attach a JPG, PNG, or WEBP profile photo.",
        code: "FILE_REQUIRED",
      });
    }

    const sig = inspectAvatarMagicBytes(req.file.buffer, req.file.originalname, req.file.mimetype);
    if (!sig.valid) {
      return res.status(400).json({ error: sig.error, code: sig.code });
    }

    req.validatedAvatar = sig;
    return next();
  });
}
