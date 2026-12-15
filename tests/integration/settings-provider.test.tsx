// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import {
  SettingsProvider,
  useSettings,
} from "@/components/providers/settings-provider";

const storageKey = "poppi-settings-v1";

function wrapper({ children }: { children: ReactNode }) {
  return <SettingsProvider>{children}</SettingsProvider>;
}

function setNavigatorLanguages(languages: string[]) {
  Object.defineProperty(window.navigator, "languages", {
    configurable: true,
    value: languages,
  });
  Object.defineProperty(window.navigator, "language", {
    configurable: true,
    value: languages[0] ?? "en-US",
  });
}

describe("SettingsProvider locale persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, "", "/");
    setNavigatorLanguages(["en-US"]);
  });

  it("uses a supported browser locale when no saved settings exist", async () => {
    setNavigatorLanguages(["fr-FR", "en-US"]);
    const { result } = renderHook(() => useSettings(), { wrapper });

    await waitFor(() => expect(result.current.isHydrated).toBe(true));
    expect(result.current.locale).toBe("fr");
  });

  it("gives a saved locale precedence over the browser locale", async () => {
    setNavigatorLanguages(["fr-FR"]);
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        locale: "en",
        profile: { displayName: "Stored User" },
        onboardingCompleted: true,
        tasteProfile: { favoriteMovieIds: ["midsommar"] },
        moviePreferences: {
          likedGenres: ["comedy"],
          avoidedGenres: ["horror"],
          recommendationStyle: "familiar",
          preferredMovieLength: "under-120",
        },
      }),
    );

    const { result } = renderHook(() => useSettings(), { wrapper });
    await waitFor(() => expect(result.current.isHydrated).toBe(true));

    expect(result.current.locale).toBe("en");
    expect(result.current.profile.displayName).toBe("Stored User");
    expect(result.current.tasteProfile.favoriteMovieIds).toEqual(["midsommar"]);
  });

  it("persists a locale change without changing profile, preferences or taste data", async () => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        locale: "en",
        profile: { displayName: "Stored User" },
        onboardingCompleted: true,
        tasteProfile: { favoriteMovieIds: ["midsommar"] },
        moviePreferences: {
          likedGenres: ["comedy"],
          avoidedGenres: ["horror"],
          recommendationStyle: "adventurous",
          preferredMovieLength: "120-plus",
        },
      }),
    );
    const { result } = renderHook(() => useSettings(), { wrapper });
    await waitFor(() => expect(result.current.isHydrated).toBe(true));

    act(() => result.current.saveLocale("fr"));

    const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}");
    expect(stored).toMatchObject({
      locale: "fr",
      profile: { displayName: "Stored User" },
      onboardingCompleted: true,
      tasteProfile: { favoriteMovieIds: ["midsommar"] },
      moviePreferences: {
        likedGenres: ["comedy"],
        avoidedGenres: ["horror"],
        recommendationStyle: "adventurous",
        preferredMovieLength: "120-plus",
      },
    });
  });
});
