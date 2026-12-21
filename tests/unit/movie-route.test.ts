import { describe, expect, it, vi } from "vitest";

import { decodeMovieRouteId, loadMovieRoutePageData } from "@/lib/movies/movie-route";
import type { MoviePageData } from "@/lib/movies/movie-page-data";

const resolvedRemotePage = {
  status: "success",
  requestedId: "tmdb:157336",
  resolvedBy: "tmdb",
  details: {
    kind: "details",
    id: "tmdb:157336",
    source: "tmdb",
    sourceId: "157336",
    title: "Synthetic remote movie",
    originalTitle: "Synthetic remote movie",
    year: 2014,
    genres: [],
    artwork: { poster: null, backdrop: null },
    rating: { status: "missing" },
    language: {
      requestedLocale: "en",
      requestedTmdbLocale: "en-US",
      originalLanguage: "en",
      titleSource: "localized",
    },
    runtimeMinutes: null,
    synopsis: null,
    directors: null,
    productionCountries: [],
  },
  credits: {
    status: "empty",
    credits: {
      movie: { id: "tmdb:157336", source: "tmdb", sourceId: "157336" },
      directors: [],
      cast: [],
    },
  },
} satisfies MoviePageData;

describe("movie route identity boundary", () => {
  it("decodes the exact owner URL segment before resolution", async () => {
    const url = new URL("http://127.0.0.1:3000/movies/tmdb%3A157336?from=home");
    const routeId = url.pathname.split("/").at(-1)!;
    const loader = vi.fn(async () => resolvedRemotePage);

    const result = await loadMovieRoutePageData(routeId, "en", loader);

    expect(routeId).toBe("tmdb%3A157336");
    expect(loader).toHaveBeenCalledWith({ movieId: "tmdb:157336", locale: "en" });
    expect(result).toEqual(resolvedRemotePage);
  });

  it("preserves an already canonical remote identity", () => {
    expect(decodeMovieRouteId("tmdb:157336")).toEqual({
      valid: true,
      movieId: "tmdb:157336",
    });
  });

  it("preserves existing local identities", async () => {
    const loader = vi.fn(async () => ({
      status: "failure",
      requestedId: "midsommar",
      reason: "not-found",
    } satisfies MoviePageData));

    await loadMovieRoutePageData("midsommar", "fr", loader);
    expect(loader).toHaveBeenCalledWith({ movieId: "midsommar", locale: "fr" });
  });

  it("rejects malformed percent encoding before resolver access", async () => {
    const loader = vi.fn(async () => resolvedRemotePage);
    const result = await loadMovieRoutePageData("tmdb%ZZ157336", "en", loader);

    expect(result).toEqual({
      status: "failure",
      requestedId: "tmdb%ZZ157336",
      reason: "invalid-identity",
    });
    expect(loader).not.toHaveBeenCalled();
  });
});
