import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { messages } from "@/lib/i18n/messages";

function collectSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      collectSourceFiles(fullPath, out);
    } else if (fullPath.endsWith(".ts") || fullPath.endsWith(".tsx")) {
      out.push(fullPath);
    }
  }
  return out;
}

function resolveKey(source: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((current, part) => {
    if (current && typeof current === "object" && part in current) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, source);
}

function collectUsedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  const patterns = [
    /\bt\(\s*["']([^"']+)["']/g,
    /\blabelKey\s*:\s*["']([^"']+)["']/g,
  ];

  for (const file of collectSourceFiles(join(process.cwd(), "src"))) {
    const contents = readFileSync(file, "utf8");
    for (const pattern of patterns) {
      for (const match of contents.matchAll(pattern)) {
        const key = match[1];
        if (key.includes(".") && !key.includes(" ")) {
          keys.set(key, file);
        }
      }
    }
  }

  return keys;
}

describe("i18n usage", () => {
  const usedKeys = collectUsedKeys();

  it("finds translation keys referenced in source files", () => {
    expect(usedKeys.size).toBeGreaterThan(0);
  });

  it("resolves every literal translation key in both locales", () => {
    const missing: string[] = [];

    for (const [key, file] of usedKeys) {
      const pt = resolveKey(messages.pt, key);
      const en = resolveKey(messages.en, key);
      if (typeof pt !== "string" || typeof en !== "string") {
        missing.push(`${key} (referenced in ${file})`);
      }
    }

    expect(missing).toEqual([]);
  });
});
