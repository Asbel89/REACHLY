import { describe, expect, it } from "vitest";

import { messages } from "@/lib/i18n/messages";

function flatten(value: unknown, prefix = "", out = new Map<string, string>()): Map<string, string> {
  if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${prefix}[${index}]`, out));
    return out;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
    return out;
  }
  out.set(prefix, typeof value);
  return out;
}

describe("i18n dictionaries", () => {
  const pt = flatten(messages.pt);
  const en = flatten(messages.en);

  it("has the same keys in PT and EN", () => {
    const missingInEn = [...pt.keys()].filter((key) => !en.has(key));
    const missingInPt = [...en.keys()].filter((key) => !pt.has(key));

    expect(missingInEn).toEqual([]);
    expect(missingInPt).toEqual([]);
  });

  it("has the same value types in PT and EN", () => {
    for (const [key, type] of pt) {
      expect(en.get(key), key).toBe(type);
    }
  });

  it("has non-empty strings for every leaf", () => {
    for (const [key] of pt) {
      const resolve = (source: unknown, path: string): unknown => {
        const parts = path
          .replace(/\[(\d+)\]/g, ".$1")
          .split(".")
          .filter(Boolean);
        return parts.reduce<unknown>((current, part) => {
          if (current && typeof current === "object") {
            return (current as Record<string, unknown>)[part];
          }
          return undefined;
        }, source);
      };

      const ptValue = resolve(messages.pt, key);
      const enValue = resolve(messages.en, key);
      expect(typeof ptValue, key).toBe("string");
      expect((ptValue as string).trim().length, `pt:${key}`).toBeGreaterThan(0);
      expect((enValue as string).trim().length, `en:${key}`).toBeGreaterThan(0);
    }
  });
});
