# OCR Module Placeholder (Phase 9)

Phase 9 will implement medical report image preprocessing (OpenCV) and optical character recognition (EasyOCR) behind an internal endpoint (`POST /api/v1/ocr/extract`) invoked exclusively by the Express backend.

Safety constraints enforced in Phase 9:
- Strict file-type & file-size validation on the Express gateway.
- OCR output is always presented to the patient for manual verification/editing before clinical review.
- Unverified OCR output never alters deterministic Emergency Safety rules.
