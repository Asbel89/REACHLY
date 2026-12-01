import { describe, expect, it } from "vitest";

import {
  formatBytes,
  initials,
  safeRedirectPath,
  toDateInputValue,
  truncate,
} from "@/lib/utils";

describe("safeRedirectPath", () => {
  it("keeps internal paths", () => {
    expect(safeRedirectPath("/dashboard/applications")).toBe("/dashboard/applications");
    expect(safeRedirectPath("/admin?status=approved")).toBe("/admin?status=approved");
  });

  it("blocks external and protocol-relative redirects", () => {
    expect(safeRedirectPath("https://evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("//evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("javascript:alert(1)")).toBe("/dashboard");
    expect(safeRedirectPath(null)).toBe("/dashboard");
  });
});

describe("display helpers", () => {
  it("builds initials", () => {
    expect(initials("Ana Maria Silva")).toBe("AM");
    expect(initials("  ")).toBe("");
  });

  it("formats bytes", () => {
    expect(formatBytes(null)).toBe("0 KB");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("truncates long values to at most the requested length", () => {
    expect(truncate("short", 10)).toBe("short");
    expect(truncate("0123456789abcdef", 10)).toBe("012345678…");
    expect(truncate("0123456789abcdef", 10)).toHaveLength(10);
  });

  it("converts dates for date inputs", () => {
    expect(toDateInputValue("2026-12-01T12:00:00.000Z")).toBe("2026-12-01");
    expect(toDateInputValue(null)).toBe("");
  });
});
