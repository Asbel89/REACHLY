import "server-only";

import { cookies } from "next/headers";

import {
  createTranslator,
  defaultLocale,
  getMessages,
  isLocale,
  LOCALE_COOKIE,
  type Locale,
  type Translator,
} from "./index";
import type { Messages } from "./messages";

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : defaultLocale;
}

export async function getDictionary(locale?: Locale): Promise<Messages> {
  const resolved = locale ?? (await getLocale());
  return getMessages(resolved);
}

export async function getI18n(): Promise<{
  locale: Locale;
  dictionary: Messages;
  t: Translator;
}> {
  const locale = await getLocale();
  const dictionary = getMessages(locale);
  return { locale, dictionary, t: createTranslator(dictionary) };
}
