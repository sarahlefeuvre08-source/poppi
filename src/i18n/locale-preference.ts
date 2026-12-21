import { defaultLocale, supportedLocales } from "@/i18n/config";
import type { Locale } from "@/i18n/types";

export const localePreferenceCookie = "poppi-locale";

export function parseLocalePreference(value: string | null | undefined): Locale {
  return supportedLocales.includes(value as Locale)
    ? (value as Locale)
    : defaultLocale;
}

export function serializeLocalePreference(locale: Locale, secure = false) {
  const secureAttribute = secure ? "; Secure" : "";
  return `${localePreferenceCookie}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secureAttribute}`;
}
