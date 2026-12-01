import { messages, type Messages } from "./messages";

export const locales = ["pt", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "pt";
export const LOCALE_COOKIE = "reachly_locale";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export function normalizeLocale(value: unknown): Locale {
  return isLocale(value) ? value : defaultLocale;
}

export type Translator = (
  key: string,
  values?: Record<string, string | number>,
) => string;

function resolvePath(source: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, part) => {
    if (current && typeof current === "object" && part in current) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, source);
}

export function createTranslator(dictionary: Messages): Translator {
  return (key, values) => {
    const resolved = resolvePath(dictionary, key);
    let text = typeof resolved === "string" ? resolved : key;

    if (values) {
      text = text.replace(/\{(\w+)\}/g, (match, name: string) =>
        values[name] !== undefined ? String(values[name]) : match,
      );
    }

    return text;
  };
}

export function getMessages(locale: Locale): Messages {
  return messages[locale];
}

export function getStatusCodeLabelKey(status: string): string {
  return `statuses.${status}`;
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "pt" ? "pt-BR" : "en-IE").format(value);
}

export function formatDate(
  value: string | Date | null | undefined,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "short",
    year: "numeric",
  },
): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-IE", options).format(date);
}

export function formatDateTime(value: string | Date | null | undefined, locale: Locale): string {
  return formatDate(value, locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
