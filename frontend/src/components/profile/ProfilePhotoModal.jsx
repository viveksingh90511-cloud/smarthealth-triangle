import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Move,
  RotateCcw,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { deleteMyAvatar, uploadMyAvatar } from "../../api/usersApi.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import Button from "../ui/Button.jsx";
import UserAvatar from "./UserAvatar.jsx";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const ALLOWED_EXTS = [".jpg", ".jpeg", ".png", ".webp"];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const CROP_VIEWPORT_PX = 224;
const EXPORT_SIZE_PX = 512;

function validateClientFile(file) {
  if (!file) return "Please choose an image file.";
  const nameLower = String(file.name || "").toLowerCase();
  const mimeLower = String(file.type || "").toLowerCase();
  const hasValidExt = ALLOWED_EXTS.some((ext) => nameLower.endsWith(ext));
  const hasValidMime = ALLOWED_TYPES.has(mimeLower);

  if (!hasValidMime || (nameLower.includes(".") && !hasValidExt)) {
    return "Unsupported format. Please select a JPG, JPEG, PNG, or WEBP image.";
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return "File is too large. Maximum allowed profile photo size is 5 MB.";
  }
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  return null;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read the selected image file."));
    reader.readAsDataURL(file);
  });
}

async function renderCroppedAvatar({ imgEl, originalFile, fallbackDataUrl, zoom, offsetX, offsetY }) {
  const outputMime =
    originalFile?.type === "image/png" || originalFile?.type === "image/webp"
      ? originalFile.type
      : "image/jpeg";
  const ext = outputMime === "image/png" ? "png" : outputMime === "image/webp" ? "webp" : "jpg";

  if (
    !imgEl ||
    !imgEl.naturalWidth ||
    !imgEl.naturalHeight ||
    typeof document === "undefined"
  ) {
    return {
      file: originalFile,
      dataUrl: fallbackDataUrl,
    };
  }

  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_SIZE_PX;
  canvas.height = EXPORT_SIZE_PX;
  const ctx = canvas.getContext?.("2d");
  if (!ctx) {
    return { file: originalFile, dataUrl: fallbackDataUrl };
  }

  const natW = imgEl.naturalWidth;
  const natH = imgEl.naturalHeight;
  const baseScale = Math.max(CROP_VIEWPORT_PX / natW, CROP_VIEWPORT_PX / natH);
  const totalScale = baseScale * zoom;
  const drawW = natW * totalScale * (EXPORT_SIZE_PX / CROP_VIEWPORT_PX);
  const drawH = natH * totalScale * (EXPORT_SIZE_PX / CROP_VIEWPORT_PX);
  const center = EXPORT_SIZE_PX / 2;
  const dx = center - drawW / 2 + offsetX * (EXPORT_SIZE_PX / CROP_VIEWPORT_PX);
  const dy = center - drawH / 2 + offsetY * (EXPORT_SIZE_PX / CROP_VIEWPORT_PX);

  ctx.clearRect(0, 0, EXPORT_SIZE_PX, EXPORT_SIZE_PX);
  ctx.drawImage(imgEl, dx, dy, drawW, drawH);

  const blob = await new Promise((resolve) => {
    if (typeof canvas.toBlob === "function") {
      canvas.toBlob((b) => resolve(b), outputMime, 0.92);
    } else {
      resolve(null);
    }
  });

  let dataUrl = fallbackDataUrl;
  try {
    const exported = canvas.toDataURL(outputMime, 0.92);
    if (exported && exported.startsWith("data:image/")) {
      dataUrl = exported;
    }
  } catch {
    // Ignore toDataURL errors in restricted test environments
  }

  if (!blob) {
    return { file: originalFile, dataUrl };
  }

  const fileName = `avatar.${ext}`;
  const croppedFile = new File([blob], fileName, { type: outputMime });
  return { file: croppedFile, dataUrl };
}

export default function ProfilePhotoModal({ open, onClose }) {
  const {
    user,
    avatarUrl,
    isPreviewMode,
    updateUser,
    setPreviewAvatar,
    clearPreviewAvatar,
  } = useAuth();
  const { addToast } = useToast();
  const isTest = import.meta.env.MODE === "test";
  const reduceMotion = useReducedMotion() || isTest;

  const fileInputRef = useRef(null);
  const cropImgRef = useRef(null);
  const dragStateRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [stagedSrc, setStagedSrc] = useState("");
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  const resetStaging = useCallback(() => {
    setSelectedFile(null);
    setStagedSrc("");
    setNaturalSize({ width: 0, height: 0 });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setProgress(0);
    setErrorMsg("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  useEffect(() => {
    if (!open) {
      resetStaging();
      setDragActive(false);
    }
  }, [open, resetStaging]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !uploading && !removing) {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, uploading, removing, onClose]);

  const clampOffset = useCallback(
    (rawX, rawY, targetZoom) => {
      const natW = naturalSize.width || CROP_VIEWPORT_PX;
      const natH = naturalSize.height || CROP_VIEWPORT_PX;
      const baseScale = Math.max(CROP_VIEWPORT_PX / natW, CROP_VIEWPORT_PX / natH);
      const renderedW = natW * baseScale * targetZoom;
      const renderedH = natH * baseScale * targetZoom;
      const maxX = Math.max(0, (renderedW - CROP_VIEWPORT_PX) / 2);
      const maxY = Math.max(0, (renderedH - CROP_VIEWPORT_PX) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, rawX)),
        y: Math.min(maxY, Math.max(-maxY, rawY)),
      };
    },
    [naturalSize]
  );

  const handleFileChosen = async (file) => {
    if (!file) return;
    setErrorMsg("");
    const validationErr = validateClientFile(file);
    if (validationErr) {
      setErrorMsg(validationErr);
      addToast({ type: "error", title: "Invalid Photo", message: validationErr });
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setSelectedFile(file);
      setStagedSrc(dataUrl);
      setZoom(1.1);
      setOffset({ x: 0, y: 0 });
    } catch (err) {
      const msg = err?.message || "Failed to load selected image preview.";
      setErrorMsg(msg);
      addToast({ type: "error", title: "Preview Error", message: msg });
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) handleFileChosen(dropped);
  };

  const handlePointerDown = (e) => {
    if (!stagedSrc) return;
    e.preventDefault();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragStateRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setOffset(clampOffset(dragStateRef.current.originX + dx, dragStateRef.current.originY + dy, zoom));
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const handleZoomChange = (nextZoom) => {
    const clamped = Math.min(3, Math.max(1, Number(nextZoom) || 1));
    setZoom(clamped);
    setOffset((prev) => clampOffset(prev.x, prev.y, clamped));
  };

  const handleSavePhoto = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setProgress(15);
    setErrorMsg("");

    try {
      const { file: croppedFile, dataUrl } = await renderCroppedAvatar({
        imgEl: cropImgRef.current,
        originalFile: selectedFile,
        fallbackDataUrl: stagedSrc,
        zoom,
        offsetX: offset.x,
        offsetY: offset.y,
      });

      if (isPreviewMode) {
        setProgress(85);
        setPreviewAvatar(dataUrl);
        setProgress(100);
        addToast({
          type: "success",
          title: "Profile Photo Updated",
          message: "Saved locally in preview mode.",
        });
        onClose();
        return;
      }

      const res = await uploadMyAvatar(croppedFile, {
        onUploadProgress: (evt) => {
          if (evt?.total) {
            const pct = Math.min(98, Math.max(20, Math.round((evt.loaded / evt.total) * 100)));
            setProgress(pct);
          } else {
            setProgress(65);
          }
        },
      });

      setProgress(100);
      if (res?.user) {
        updateUser(res.user);
      } else if (res?.profilePhotoUrl) {
        updateUser({ profilePhotoUrl: res.profilePhotoUrl, profilePhotoUpdatedAt: new Date().toISOString() });
      }
      addToast({
        type: "success",
        title: "Profile Photo Saved",
        message: "Your new profile photo is live across your account.",
      });
      onClose();
    } catch (err) {
      const msg = err?.message || "Failed to upload profile photo. Please try again.";
      setErrorMsg(msg);
      addToast({ type: "error", title: "Upload Failed", message: msg });
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePhoto = async () => {
    setRemoving(true);
    setErrorMsg("");
    try {
      if (isPreviewMode) {
        clearPreviewAvatar();
      } else {
        const res = await deleteMyAvatar();
        if (res?.user) {
          updateUser(res.user);
        } else {
          updateUser({ profilePhotoUrl: "", profilePhotoUpdatedAt: null });
        }
      }
      resetStaging();
      addToast({
        type: "success",
        title: "Profile Photo Removed",
        message: "Reverted to your initials avatar.",
      });
      onClose();
    } catch (err) {
      const msg = err?.message || "Could not remove profile photo.";
      setErrorMsg(msg);
      addToast({ type: "error", title: "Remove Failed", message: msg });
    } finally {
      setRemoving(false);
    }
  };

  const hasCurrentPhoto = Boolean(avatarUrl);
  const baseScale =
    naturalSize.width && naturalSize.height
      ? Math.max(CROP_VIEWPORT_PX / naturalSize.width, CROP_VIEWPORT_PX / naturalSize.height)
      : 1;

  const dialogCard = (
    <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/20 bg-[#0A1328]/95 text-white shadow-[0_28px_80px_-14px_rgba(2,6,23,0.8)] backdrop-blur-2xl">
      <span
        aria-hidden="true"
        className="block h-1 w-full bg-gradient-to-r from-[#4F46E5] via-[#06B6D4] to-[#14B8A6]"
      />

      <div className="flex items-start justify-between border-b border-white/10 px-6 py-4">
        <div>
          <h3 className="font-[var(--font-display)] text-lg font-extrabold text-white">
            Manage Profile Photo
          </h3>
          <p className="mt-0.5 text-xs text-slate-300">
            Upload JPG, JPEG, PNG, or WEBP up to 5 MB and crop inside the circular frame.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={uploading || removing}
          aria-label="Close modal"
          className="rounded-xl p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-5 px-6 py-5">
        <input
          ref={fileInputRef}
          type="file"
          data-testid="avatar-file-input"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) handleFileChosen(picked);
          }}
        />

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-400/35 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-100"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
            <span>{errorMsg}</span>
          </div>
        )}

        {stagedSrc ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ width: CROP_VIEWPORT_PX, height: CROP_VIEWPORT_PX }}
                className="relative cursor-grab touch-none overflow-hidden rounded-full border-2 border-cyan-400/60 bg-[#050B18] shadow-[0_0_32px_-6px_rgba(6,182,212,0.5)] ring-4 ring-[#4F46E5]/30 active:cursor-grabbing"
                aria-label="Circular profile photo crop area"
              >
                <img
                  ref={cropImgRef}
                  src={stagedSrc}
                  alt="Crop preview"
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setNaturalSize({
                      width: img.naturalWidth || CROP_VIEWPORT_PX,
                      height: img.naturalHeight || CROP_VIEWPORT_PX,
                    });
                  }}
                  style={
                    naturalSize.width
                      ? {
                          width: naturalSize.width * baseScale * zoom,
                          height: naturalSize.height * baseScale * zoom,
                          maxWidth: "none",
                          transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                        }
                      : {
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          transform: `scale(${zoom}) translate(${offset.x}px, ${offset.y}px)`,
                        }
                  }
                  className={
                    naturalSize.width
                      ? "pointer-events-none absolute top-1/2 left-1/2 select-none"
                      : "pointer-events-none h-full w-full select-none"
                  }
                />
              </div>

              <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                <Move className="h-3.5 w-3.5 text-cyan-300" />
                Drag photo to reposition and adjust zoom below
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleZoomChange(zoom - 0.15)}
                  aria-label="Zoom out"
                  className="rounded-lg bg-white/10 p-1.5 text-slate-200 transition hover:bg-white/20"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <input
                  type="range"
                  aria-label="Zoom profile photo"
                  min="1"
                  max="3"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => handleZoomChange(e.target.value)}
                  className="h-1.5 flex-1 cursor-pointer accent-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => handleZoomChange(zoom + 0.15)}
                  aria-label="Zoom in"
                  className="rounded-lg bg-white/10 p-1.5 text-slate-200 transition hover:bg-white/20"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  aria-label="Reset crop"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/15"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-2 py-1">
              <UserAvatar src={avatarUrl} name={user?.name} size="xl" ring />
              <p className="text-xs font-medium text-slate-300">
                {hasCurrentPhoto ? "Current profile photo" : "No profile photo yet — showing initials"}
              </p>
            </div>

            <div
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
                dragActive
                  ? "border-cyan-400 bg-cyan-500/15"
                  : "border-white/20 bg-white/5 hover:border-cyan-400/50 hover:bg-white/8"
              }`}
            >
              <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4F46E5]/30 to-[#06B6D4]/30 text-cyan-300 ring-1 ring-cyan-400/30">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-white">
                Drag &amp; drop a profile photo here
              </p>
              <p className="mt-1 text-xs text-slate-300">
                Supports JPG, JPEG, PNG, WEBP · Max 5 MB
              </p>
              <Button
                type="button"
                size="sm"
                className="mt-4"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {hasCurrentPhoto ? "Change Photo" : "Upload New Photo"}
              </Button>
            </div>
          </div>
        )}

        {uploading && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-cyan-200">
              <span>Uploading photo...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] via-[#06B6D4] to-[#14B8A6] transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 bg-black/25 px-6 py-4">
        <div className="flex items-center gap-2">
          {stagedSrc ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="!border-white/20 !bg-white/5 !text-slate-100 hover:!bg-white/15"
            >
              Choose Different Photo
            </Button>
          ) : (
            hasCurrentPhoto && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={removing}
                disabled={uploading}
                onClick={handleRemovePhoto}
                className="!border-red-400/35 !bg-red-500/15 !text-red-100 hover:!bg-red-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Photo
              </Button>
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading || removing}
            onClick={onClose}
            className="!border-white/20 !bg-white/5 !text-slate-100 hover:!bg-white/15"
          >
            Cancel
          </Button>
          {stagedSrc && (
            <Button type="button" size="sm" loading={uploading} onClick={handleSavePhoto}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Save Photo
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  if (isTest) {
    if (!open) return null;
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#040916]/75 p-4 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-label="Manage Profile Photo"
        onClick={(e) => {
          if (e.target === e.currentTarget && !uploading && !removing) onClose();
        }}
      >
        {dialogCard}
      </div>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040916]/75 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Manage Profile Photo"
          onClick={(e) => {
            if (e.target === e.currentTarget && !uploading && !removing) onClose();
          }}
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-lg"
          >
            {dialogCard}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

