import { describe, expect, it } from "vitest";

import { detectPreferredLocale } from "@/i18n/config";

describe("locale detection", () => {
  it.each([
    [["en-US"], "en"],
    [["en-GB"], "en"],
    [["fr-FR"], "fr"],
    [["fr_CA"], "fr"],
    [["es-ES", "fr-FR"], "fr"],
  ] as const)("maps supported browser languages %j", (languages, expected) => {
    expect(detectPreferredLocale(languages)).toBe(expected);
  });

  it("falls back to English for unsupported or empty language lists", () => {
    expect(detectPreferredLocale(["es-ES", "de-DE"])).toBe("en");
    expect(detectPreferredLocale([])).toBe("en");
  });
});
