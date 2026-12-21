import { describe, expect, it } from "vitest";

import { parseLocalePreference, serializeLocalePreference } from "@/i18n/locale-preference";

describe("server locale preference bridge", () => {
  it.each([["en", "en"], ["fr", "fr"], ["es", "en"], ["FR", "en"], [undefined, "en"]] as const)(
    "allowlists %s as %s",
    (input, expected) => expect(parseLocalePreference(input)).toBe(expected),
  );

  it("serializes only the locale with bounded cookie attributes", () => {
    expect(serializeLocalePreference("fr", true)).toBe(
      "poppi-locale=fr; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
    );
  });
});
