"""OpenCV image preprocessing, quality diagnostics, and PyMuPDF PDF extraction.

Handles:
1. File signature (magic-byte) validation for PDF, PNG, and JPEG documents.
2. Image quality assessment (blur variance, brightness, contrast, resolution).
3. Geometric deskewing / rotation correction for camera photos and tilted scans.
4. Upscaling/downscaling, grayscale conversion, denoising, CLAHE contrast enhancement,
   and adaptive thresholding.
5. Multi-page PDF handling using PyMuPDF (`fitz`) with digital-text fast-path and
   automatic high-DPI rasterization for scanned/image-only PDF pages.
"""

from __future__ import annotations

import io
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from pypdf import PdfReader

try:  # pragma: no cover - optional if environment lacks native PyMuPDF
    import pymupdf as fitz  # type: ignore

    PYMUPDF_AVAILABLE = True
    _PYMUPDF_IMPORT_ERROR: Optional[str] = None
except Exception as exc:  # pragma: no cover
    try:
        import fitz  # type: ignore

        PYMUPDF_AVAILABLE = True
        _PYMUPDF_IMPORT_ERROR = None
    except Exception as exc2:
        fitz = None  # type: ignore
        PYMUPDF_AVAILABLE = False
        _PYMUPDF_IMPORT_ERROR = f"{type(exc2).__name__}: {exc2}"


PDF_MAGIC = b"%PDF-"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
JPEG_MAGIC = b"\xff\xd8\xff"

ALLOWED_MIME_TYPES = {"application/pdf", "image/png", "image/jpeg", "image/jpg"}
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}


def validate_file_signature(raw_bytes: bytes, filename: str = "", content_type: str = "") -> str:
    """Validate uploaded bytes against declared extension/MIME and magic-byte signatures.

    Returns 'pdf' or 'image' on success; raises ValueError otherwise.
    """
    if not raw_bytes:
        raise ValueError("Uploaded file is empty.")

    lower_name = (filename or "").lower().strip()
    lower_mime = (content_type or "").lower().strip()

    has_pdf_hint = lower_mime == "application/pdf" or lower_name.endswith(".pdf")
    has_png_hint = lower_mime == "image/png" or lower_name.endswith(".png")
    has_jpeg_hint = lower_mime in {"image/jpeg", "image/jpg"} or lower_name.endswith((".jpg", ".jpeg"))

    if not (has_pdf_hint or has_png_hint or has_jpeg_hint):
        raise ValueError("Unsupported file type. Upload PDF, PNG, or JPEG files only.")

    header = raw_bytes[:1024]
    if has_pdf_hint:
        if PDF_MAGIC not in header:
            raise ValueError("Corrupted or invalid PDF file signature.")
        return "pdf"

    if raw_bytes.startswith(PNG_MAGIC):
        if lower_name.endswith((".jpg", ".jpeg")) and lower_mime in {"image/jpeg", "image/jpg"}:
            raise ValueError("File content does not match declared JPEG extension.")
        return "image"

    if raw_bytes.startswith(JPEG_MAGIC):
        if lower_name.endswith(".png") and lower_mime == "image/png":
            raise ValueError("File content does not match declared PNG extension.")
        return "image"

    raise ValueError("Corrupted or invalid PNG/JPEG file signature.")


def assess_image_quality(bgr_img: np.ndarray) -> Dict[str, Any]:
    """Evaluate sharpness, contrast, brightness, and resolution before enhancement."""
    if bgr_img is None or bgr_img.size == 0:
        raise ValueError("Empty image buffer.")

    gray = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2GRAY) if len(bgr_img.shape) == 3 else bgr_img
    height, width = gray.shape[:2]

    is_low_resolution = bool(min(width, height) < 400 or (width * height) < 180_000)
    blur_variance = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    is_blurry = bool(blur_variance < 65.0)
    contrast_std = float(np.std(gray))
    is_low_contrast = bool(contrast_std < 22.0)
    brightness_mean = float(np.mean(gray))
    is_too_dark = bool(brightness_mean < 45.0)
    is_washed_out = bool(brightness_mean > 248.0 and contrast_std < 18.0)

    sharpness_score = min(blur_variance / 180.0, 1.0)
    contrast_score = min(contrast_std / 55.0, 1.0)
    resolution_score = min((width * height) / 500_000.0, 1.0)
    brightness_penalty = 0.25 if (is_too_dark or is_washed_out) else 0.0
    quality_score = max(
        0.0,
        min(1.0, (0.45 * sharpness_score) + (0.30 * contrast_score) + (0.25 * resolution_score) - brightness_penalty),
    )

    warnings: List[str] = []
    if is_blurry:
        warnings.append(
            f"Image appears blurry (sharpness variance={blur_variance:.1f}). Please double-check all numbers."
        )
    if is_low_resolution:
        warnings.append(
            f"Low image resolution ({width}x{height}px); upscaling applied, but small digits may be misread."
        )
    if is_low_contrast:
        warnings.append("Low image contrast detected; CLAHE enhancement applied.")
    if is_too_dark:
        warnings.append("Image is dark/underexposed; please ensure good lighting if re-uploading.")
    if is_washed_out:
        warnings.append("Image appears washed out or nearly blank; verify all extracted values manually.")

    is_low_quality = bool(is_blurry or is_low_contrast or is_too_dark or is_washed_out or is_low_resolution)

    return {
        "width": int(width),
        "height": int(height),
        "blur_variance": round(blur_variance, 2),
        "contrast_std": round(contrast_std, 2),
        "brightness_mean": round(brightness_mean, 2),
        "quality_score": round(quality_score, 3),
        "is_blurry": is_blurry,
        "is_low_resolution": is_low_resolution,
        "is_low_contrast": is_low_contrast,
        "is_too_dark": is_too_dark,
        "is_washed_out": is_washed_out,
        "is_low_quality": is_low_quality,
        "warnings": warnings,
    }


def _estimate_skew_angle(gray: np.ndarray) -> float:
    """Estimate text-line skew angle in degrees using horizontal morphology + Hough lines."""
    _, inv = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    if int(np.count_nonzero(inv)) < 100:
        return 0.0

    # Connect nearby characters along text lines to measure line slope reliably
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (25, 3))
    connected = cv2.dilate(inv, kernel, iterations=1)
    edges = cv2.Canny(connected, 50, 150)
    lines = cv2.HoughLinesP(
        edges,
        rho=1,
        theta=np.pi / 180.0,
        threshold=40,
        minLineLength=max(40, int(gray.shape[1] * 0.08)),
        maxLineGap=15,
    )

    angles: List[float] = []
    weights: List[float] = []
    if lines is not None:
        for seg in np.asarray(lines).reshape(-1, 4):
            x1, y1, x2, y2 = seg
            dx = float(x2 - x1)
            dy = float(y2 - y1)
            length = float(np.hypot(dx, dy))
            if length < 30.0 or abs(dx) < 1e-3:
                continue
            deg = float(np.degrees(np.arctan2(dy, dx)))
            if deg > 90.0:
                deg -= 180.0
            elif deg < -90.0:
                deg += 180.0
            if -25.0 <= deg <= 25.0:
                angles.append(deg)
                weights.append(length)

    if angles:
        order = np.argsort(angles)
        sorted_angles = np.array(angles)[order]
        sorted_weights = np.array(weights)[order]
        cum_w = np.cumsum(sorted_weights)
        median_idx = int(np.searchsorted(cum_w, cum_w[-1] * 0.5))
        return float(sorted_angles[min(median_idx, len(sorted_angles) - 1)])

    # Fallback: minAreaRect on foreground pixels normalized to [-45, 45]
    ys, xs = np.where(inv > 0)
    if len(xs) < 100:
        return 0.0
    pts = np.column_stack((xs, ys)).astype(np.float32)
    (_center, (box_w, box_h), angle) = cv2.minAreaRect(pts)
    if box_w < box_h:
        angle = angle - 90.0
    while angle > 45.0:
        angle -= 90.0
    while angle < -45.0:
        angle += 90.0
    return float(angle) if -25.0 <= angle <= 25.0 else 0.0


def deskew_grayscale(gray: np.ndarray) -> Tuple[np.ndarray, float, bool]:
    """Correct small document tilt/skew angles while avoiding unnecessary resampling."""
    angle = _estimate_skew_angle(gray)
    if abs(angle) < 0.5 or abs(angle) > 25.0:
        return gray, round(float(angle), 2), False

    h, w = gray.shape[:2]
    center = (w / 2.0, h / 2.0)
    mat = cv2.getRotationMatrix2D(center, angle, 1.0)
    cos_a = abs(mat[0, 0])
    sin_a = abs(mat[0, 1])
    new_w = int((h * sin_a) + (w * cos_a))
    new_h = int((h * cos_a) + (w * sin_a))
    mat[0, 2] += (new_w / 2.0) - center[0]
    mat[1, 2] += (new_h / 2.0) - center[1]

    rotated = cv2.warpAffine(
        gray,
        mat,
        (new_w, new_h),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=255,
    )
    return rotated, round(float(angle), 2), True


def preprocess_medical_image(raw_bytes: bytes) -> Dict[str, Any]:
    """Decode and preprocess an uploaded PNG/JPEG/rendered-PDF page for EasyOCR."""
    arr = np.frombuffer(raw_bytes, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is None or bgr.size == 0:
        raise ValueError("Corrupted or unreadable image file.")

    quality = assess_image_quality(bgr)

    # 1. Resize for crisp OCR character height without blowing up large phone photos
    h, w = bgr.shape[:2]
    longest = max(h, w)
    if longest < 1500:
        scale = min(6.0, 1800.0 / max(longest, 1))
        bgr = cv2.resize(bgr, None, fx=scale, fy=scale, interpolation=cv2.INTER_LANCZOS4)
    elif longest > 1900:
        scale = 1800.0 / float(longest)
        bgr = cv2.resize(bgr, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)

    # 2. Grayscale conversion
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    # 3. Deskew / rotation correction
    deskewed, skew_angle, deskew_applied = deskew_grayscale(gray)

    # 3b. Crisp unsharp-masked grayscale preserves thin digits on upscaled low-res lab photos
    blurred_mask = cv2.GaussianBlur(deskewed, (0, 0), 1.0)
    upscaled_sharp = cv2.addWeighted(deskewed, 1.55, blurred_mask, -0.55, 0)

    # 4. Noise removal (gentle on low-res images so thin table digits are not smudged)
    if not quality["is_low_resolution"] and deskewed.shape[0] * deskewed.shape[1] <= 1_200_000:
        denoised = cv2.fastNlMeansDenoising(deskewed, None, h=4, templateWindowSize=7, searchWindowSize=21)
    else:
        denoised = cv2.bilateralFilter(deskewed, d=5, sigmaColor=35, sigmaSpace=35)

    # 5. CLAHE contrast enhancement
    clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
    enhanced = clahe.apply(denoised)

    # 6. Adaptive thresholding for degraded/unevenly lit camera photos
    thresholded = cv2.adaptiveThreshold(
        enhanced,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31,
        12,
    )

    return {
        "upscaled_sharp": upscaled_sharp,
        "enhanced_gray": enhanced,
        "thresholded": thresholded,
        "quality": quality,
        "skew_angle_deg": skew_angle,
        "deskew_applied": deskew_applied,
        "preprocessing_steps": [
            "quality_assessment",
            "resize_normalization",
            "grayscale",
            "deskew_correction" if deskew_applied else "deskew_check_skipped",
            "noise_removal",
            "clahe_contrast_enhancement",
            "adaptive_thresholding",
        ],
    }


def extract_pdf_pages(raw_bytes: bytes, max_pages: int = 10, dpi: int = 220) -> Dict[str, Any]:
    """Extract embedded text per PDF page and render scanned pages via PyMuPDF."""
    if PYMUPDF_AVAILABLE and fitz is not None:
        try:
            doc = fitz.open(stream=raw_bytes, filetype="pdf")
        except Exception as exc:
            raise ValueError(f"Corrupted or unreadable PDF document: {exc}") from exc

        try:
            if doc.is_encrypted and not doc.authenticate(""):
                raise ValueError("Password-protected PDFs cannot be processed automatically.")
            total_pages = len(doc)
            if total_pages == 0:
                raise ValueError("Uploaded PDF contains no pages.")

            pages: List[Dict[str, Any]] = []
            truncated = total_pages > max_pages
            for idx in range(min(total_pages, max_pages)):
                page = doc[idx]
                digital_text = (page.get_text("text") or "").strip()
                non_ws_len = len("".join(digital_text.split()))
                image_bytes: Optional[bytes] = None
                if non_ws_len < 25:
                    pix = page.get_pixmap(dpi=dpi, alpha=False)
                    image_bytes = pix.tobytes("png")
                pages.append(
                    {
                        "page_number": idx + 1,
                        "digital_text": digital_text,
                        "image_bytes": image_bytes,
                    }
                )

            return {
                "pages": pages,
                "total_pages": total_pages,
                "truncated": truncated,
                "pdf_engine": "pymupdf",
            }
        finally:
            doc.close()

    # Fallback: pypdf digital-text extraction
    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
        total_pages = len(reader.pages)
        if total_pages == 0:
            raise ValueError("Uploaded PDF contains no pages.")
        pages = []
        truncated = total_pages > max_pages
        for idx in range(min(total_pages, max_pages)):
            txt = (reader.pages[idx].extract_text() or "").strip()
            pages.append(
                {
                    "page_number": idx + 1,
                    "digital_text": txt,
                    "image_bytes": None,
                }
            )
        return {
            "pages": pages,
            "total_pages": total_pages,
            "truncated": truncated,
            "pdf_engine": "pypdf",
        }
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"Corrupted or unreadable PDF document: {exc}") from exc
