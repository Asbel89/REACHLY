import { describe, expect, it } from "vitest";

import { hasPdfMagic, isPdfMime, safeFileName, validatePdfFile, MAX_PDF_BYTES } from "@/lib/pdf";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { buildCsp, generateNonce } from "@/lib/security";

const PDF_BYTES = new Uint8Array([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, // %PDF-1.4
  ...new Array(32).fill(0x20),
  0x25, 0x25, 0x45, 0x4f, 0x46, // %%EOF
]);

describe("rate limiter", () => {
  it("allows up to limit then blocks within window", () => {
    const key = `test-${Math.random()}`;
    expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    const blocked = rateLimit(key, 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
    resetRateLimit(key);
    expect(rateLimit(key, 3, 60_000).ok).toBe(true);
  });
});

describe("PDF validation", () => {
  it("recognizes %PDF- magic", async () => {
    const f = new File([PDF_BYTES], "cv.pdf", { type: "application/pdf" });
    expect(await hasPdfMagic(f)).toBe(true);
  });

  it("rejects non-PDF bytes even with .pdf name + pdf MIME", async () => {
    const f = new File([new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c])], "evil.pdf", { type: "application/pdf" });
    const res = await validatePdfFile(f);
    expect(res.ok).toBe(false);
  });

  it("rejects PDF magic but wrong MIME", async () => {
    const f = new File([PDF_BYTES], "cv.pdf", { type: "text/html" });
    const res = await validatePdfFile(f);
    expect(res.ok).toBe(false);
  });

  it("rejects wrong extension", async () => {
    const f = new File([PDF_BYTES], "cv.exe", { type: "application/pdf" });
    const res = await validatePdfFile(f);
    expect(res.ok).toBe(false);
  });

  it("rejects oversized files", async () => {
    const big = new Uint8Array(MAX_PDF_BYTES + 1);
    big.set(PDF_BYTES, 0);
    const f = new File([big], "cv.pdf", { type: "application/pdf" });
    const res = await validatePdfFile(f);
    expect(res.ok).toBe(false);
  });

  it("accepts a minimal well-formed PDF", async () => {
    const f = new File([PDF_BYTES], "cv.pdf", { type: "application/pdf" });
    const res = await validatePdfFile(f, { requireEof: true });
    expect(res.ok).toBe(true);
  });

  it("isPdfMime is case-insensitive and strict", () => {
    expect(isPdfMime("application/pdf")).toBe(true);
    expect(isPdfMime("APPLICATION/PDF")).toBe(true);
    expect(isPdfMime("application/pdf; charset=utf-8")).toBe(false);
    expect(isPdfMime("text/html")).toBe(false);
  });
});

describe("safeFileName", () => {
  it("strips path separators and .. traversal", () => {
    expect(safeFileName("../../etc/passwd")).not.toContain("..");
    expect(safeFileName("../../etc/passwd")).not.toContain("/");
    expect(safeFileName('a"b\nc.pdf')).not.toMatch(/["\n\r]/);
    expect(safeFileName("")).toBe("document.pdf");
    expect(safeFileName("....")).toBe("document.pdf");
  });
});

describe("CSP", () => {
  it("uses nonce + strict-dynamic and no unsafe-inline for scripts", () => {
    const csp = buildCsp({ nonce: "N0NCE", supabaseUrl: "https://x.supabase.co", isProd: true });
    expect(csp).toContain("script-src");
    expect(csp).toContain("'nonce-N0NCE'");
    expect(csp).toContain("'strict-dynamic'");
    const scriptSrc = csp.split(";").find((p) => p.trim().startsWith("script-src")) ?? "";
    expect(scriptSrc).not.toContain("unsafe-inline");
    expect(scriptSrc).not.toContain("unsafe-eval"); // prod
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("https://x.supabase.co");
  });

  it("generates distinct nonces", () => {
    expect(generateNonce()).not.toBe(generateNonce());
  });
});
