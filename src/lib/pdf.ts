/**
 * PDF validation helpers.
 *
 * Never trust a file extension or client-supplied MIME type. We require:
 *  - `.pdf` extension (cosmetic), AND
 *  - declared `application/pdf` MIME, AND
 *  - `%PDF-` magic bytes at offset 0, AND
 *  - a sane `%%EOF` marker near the end (best-effort; full structural
 *    validation requires a hardened PDF parser + malware scan, see SECURITY.md).
 */

export const PDF_MIME = "application/pdf";
export const PDF_MAGIC = "%PDF-";
export const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB, matches Storage bucket limit

export function hasPdfExtension(name: string): boolean {
  return typeof name === "string" && name.toLowerCase().endsWith(".pdf");
}

/** Read the first bytes of a Blob/File and check `%PDF-`. */
export async function hasPdfMagic(file: Blob): Promise<boolean> {
  try {
    if (file.size < PDF_MAGIC.length) return false;
    const headerBytes = new Uint8Array(await file.slice(0, PDF_MAGIC.length).arrayBuffer());
    const header = String.fromCharCode(...headerBytes);
    return header === PDF_MAGIC;
  } catch {
    return false;
  }
}

/** Best-effort `%%EOF` trailer check. Reads the tail. Does not prove validity. */
export async function hasPdfEof(file: Blob): Promise<boolean> {
  try {
    const tailLen = Math.min(file.size, 1024);
    if (tailLen < 5) return false;
    const tailBytes = new Uint8Array(await file.slice(file.size - tailLen, file.size).arrayBuffer());
    const tail = String.fromCharCode(...tailBytes);
    return tail.includes("%%EOF");
  } catch {
    return false;
  }
}

export function isPdfMime(type: string | null | undefined): boolean {
  return (type ?? "").toLowerCase() === PDF_MIME;
}

export interface PdfValidationOptions {
  maxBytes?: number;
  requireEof?: boolean;
}

/** Validate size + extension + declared MIME + magic (+ optional EOF). */
export async function validatePdfFile(file: File, opts: PdfValidationOptions = {}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const maxBytes = opts.maxBytes ?? MAX_PDF_BYTES;

  if (!(file instanceof File)) return { ok: false, reason: "not_a_file" };
  if (!file.name || !hasPdfExtension(file.name)) return { ok: false, reason: "not_pdf_extension" };
  if (!isPdfMime(file.type)) return { ok: false, reason: "not_pdf_mime" };
  if (file.size <= 0) return { ok: false, reason: "empty" };
  if (file.size > maxBytes) return { ok: false, reason: "too_large" };
  if (!(await hasPdfMagic(file))) return { ok: false, reason: "not_pdf_magic" };
  if (opts.requireEof && !(await hasPdfEof(file))) return { ok: false, reason: "no_eof" };

  return { ok: true };
}

/** Sanitize a user-supplied filename for safe `Content-Disposition` / storage keys. */
export function safeFileName(name: string, fallback = "document.pdf", max = 120): string {
  // Strip path separators, NULs, CR/LF, quotes; collapse `..`; keep alnum + . _ -
  let base = (name ?? "")
    .replace(/[\0\r\n"\\/]/g, "_")
    .replace(/\.\.+/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  base = base.replace(/^\.+/, "").slice(-max);
  // Never allow an empty, dot-only, or non-alphanumeric segment.
  if (!base || /^\.+$/.test(base) || !/[a-zA-Z0-9]/.test(base)) return fallback;
  return base;
}
