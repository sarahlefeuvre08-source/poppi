import { describe, expect, it } from "vitest";

import creditsFixture from "../fixtures/tmdb/movie-credits.complete.json";
import detailsFixture from "../fixtures/tmdb/movie-details.complete.json";
import incompleteFixture from "../fixtures/tmdb/movie-details.incomplete.json";
import summaryFixture from "../fixtures/tmdb/movie-summary.complete.json";

import { movieCatalog } from "@/data/movies";
import {
  adaptLocalMovieToCredits,
  adaptLocalMovieToDetails,
  adaptLocalMovieToSummary,
} from "@/lib/movies/local-movie-adapter";
import {
  attachCreditsToMovieDetails,
  parseTmdbMovieCredits,
  parseTmdbMovieDetails,
  parseTmdbMovieSummary,
  buildTmdbImageUrl,
  toTmdbLocale,
} from "@/lib/movies/tmdb-mapper";
import {
  validateTmdbMovieCredits,
  validateTmdbMovieDetails,
  validateTmdbMovieSummary,
} from "@/lib/movies/tmdb-schemas";

function expectSuccess<T>(result: { success: true; data: T } | { success: false }): T {
  expect(result.success).toBe(true);
  if (!result.success) throw new Error("Expected a successful result.");
  return result.data;
}

describe("TMDB upstream validation", () => {
  it("validates distinct complete summary, details and credits payloads", () => {
    expect(validateTmdbMovieSummary(summaryFixture).success).toBe(true);
    expect(validateTmdbMovieDetails(detailsFixture).success).toBe(true);
    expect(validateTmdbMovieCredits(creditsFixture).success).toBe(true);
  });

  it("accepts legitimate nullable and absent metadata", () => {
    const details = expectSuccess(validateTmdbMovieDetails(incompleteFixture));
    expect(details.runtime).toBeNull();
    expect(details.poster_path).toBeNull();
    expect(details.backdrop_path).toBeNull();
  });

  it.each([
    ["non-numeric ID", { ...summaryFixture, id: "4242" }],
    ["nonpositive ID", { ...summaryFixture, id: 0 }],
    ["unsafe ID", { ...summaryFixture, id: Number.MAX_SAFE_INTEGER + 1 }],
    ["malformed rating", { ...summaryFixture, vote_average: "7.6" }],
    ["external artwork URL", { ...summaryFixture, poster_path: "https://bad.test/a.jpg" }],
  ])("rejects %s without coercion", (_name, payload) => {
    const result = validateTmdbMovieSummary(payload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("invalid_tmdb_payload");
      expect(result.error.issues.length).toBeGreaterThan(0);
    }
  });

  it("rejects structurally invalid credits members", () => {
    const result = validateTmdbMovieCredits({
      id: 4242,
      cast: [{ id: 1, name: "", character: null, order: 0, profile_path: null }],
    });
    expect(result.success).toBe(false);
  });

  it("strips irrelevant upstream fields from validated output", () => {
    const summary = expectSuccess(validateTmdbMovieSummary(summaryFixture));
    expect(summary).not.toHaveProperty("irrelevant_upstream_field");
  });

  it("keeps direct artwork URL construction on the validated TMDB boundary", () => {
    expect(buildTmdbImageUrl("/safe-image.jpg", "w500")).toBe(
      "https://image.tmdb.org/t/p/w500/safe-image.jpg",
    );
    expect(() => buildTmdbImageUrl("https://bad.test/a.jpg", "w500")).toThrow(
      "validated TMDB image path",
    );
  });
});

describe("TMDB summary and detail mapping", () => {
  it("keeps summary and detail contracts distinct", () => {
    const summary = expectSuccess(parseTmdbMovieSummary(summaryFixture, "en"));
    const details = expectSuccess(parseTmdbMovieDetails(detailsFixture, { locale: "en" }));

    expect(summary.kind).toBe("summary");
    expect(summary).not.toHaveProperty("runtimeMinutes");
    expect(summary).not.toHaveProperty("synopsis");
    expect(details.kind).toBe("details");
    expect(details.runtimeMinutes).toBe(125);
    expect(details.directors).toBeNull();
  });

  it("maps identity, localized title, canonical genres and fixed-origin artwork", () => {
    const movie = expectSuccess(parseTmdbMovieSummary(summaryFixture, "fr"));
    expect(movie).toMatchObject({
      id: "tmdb:4242",
      source: "tmdb",
      sourceId: "4242",
      title: "Localized Fixture Movie",
      originalTitle: "Fixture Original",
      year: 2024,
      genres: [
        { tmdbId: 35, canonicalId: "comedy" },
        { tmdbId: 53, canonicalId: "thriller" },
      ],
      artwork: {
        poster: {
          source: "tmdb",
          path: "/fixture-poster.jpg",
          url: "https://image.tmdb.org/t/p/w500/fixture-poster.jpg",
        },
        backdrop: {
          source: "tmdb",
          path: "/fixture-backdrop.jpg",
          url: "https://image.tmdb.org/t/p/w1280/fixture-backdrop.jpg",
        },
      },
      language: {
        requestedLocale: "fr",
        requestedTmdbLocale: "fr-FR",
        originalLanguage: "en",
        titleSource: "localized",
      },
    });
  });

  it("falls back to original title without fabricating missing metadata", () => {
    const movie = expectSuccess(parseTmdbMovieDetails(incompleteFixture, { locale: "en" }));
    expect(movie.title).toBe("Synthetic Original");
    expect(movie.language.titleSource).toBe("original");
    expect(movie.year).toBeNull();
    expect(movie.runtimeMinutes).toBeNull();
    expect(movie.synopsis).toBeNull();
    expect(movie.artwork).toEqual({ poster: null, backdrop: null });
    expect(movie.productionCountries).toEqual([]);
  });

  it("represents a completely unavailable title explicitly", () => {
    const movie = expectSuccess(parseTmdbMovieDetails(
      { ...incompleteFixture, title: null, original_title: null },
      { locale: "en" },
    ));
    expect(movie.title).toBeNull();
    expect(movie.originalTitle).toBeNull();
    expect(movie.language.titleSource).toBe("unavailable");
  });

  it("keeps poster and backdrop independent", () => {
    const posterOnly = expectSuccess(parseTmdbMovieSummary(
      { ...summaryFixture, backdrop_path: null },
      "en",
    ));
    const backdropOnly = expectSuccess(parseTmdbMovieSummary(
      { ...summaryFixture, poster_path: null },
      "en",
    ));
    const neither = expectSuccess(parseTmdbMovieSummary(
      { ...summaryFixture, poster_path: null, backdrop_path: null },
      "en",
    ));

    expect(posterOnly.artwork.poster).not.toBeNull();
    expect(posterOnly.artwork.backdrop).toBeNull();
    expect(backdropOnly.artwork.poster).toBeNull();
    expect(backdropOnly.artwork.backdrop).not.toBeNull();
    expect(neither.artwork).toEqual({ poster: null, backdrop: null });
  });

  it("preserves unknown country codes and unknown canonical genre mappings", () => {
    const movie = expectSuccess(parseTmdbMovieDetails(
      {
        ...detailsFixture,
        genres: [...detailsFixture.genres, { id: 999999, name: "Synthetic" }],
      },
      { locale: "en" },
    ));
    expect(movie.productionCountries).toContainEqual({
      code: "ZZ",
      name: "Synthetic territory",
    });
    expect(movie.genres).toContainEqual({ tmdbId: 999999, canonicalId: null });
  });
});

describe("source-aware ratings", () => {
  it("maps a positive TMDB rating with vote count", () => {
    const movie = expectSuccess(parseTmdbMovieSummary(summaryFixture, "en"));
    expect(movie.rating).toEqual({
      status: "rated",
      source: "tmdb",
      average: 7.6,
      voteCount: 240,
    });
  });

  it("treats zero votes as unrated rather than a numeric rating", () => {
    const movie = expectSuccess(parseTmdbMovieSummary(
      { ...summaryFixture, vote_average: 0, vote_count: 0 },
      "en",
    ));
    expect(movie.rating).toEqual({ status: "unrated", source: "tmdb", voteCount: 0 });
  });

  it("distinguishes missing rating information", () => {
    const movie = expectSuccess(parseTmdbMovieSummary(
      { ...summaryFixture, vote_average: null, vote_count: null },
      "en",
    ));
    expect(movie.rating).toEqual({ status: "missing" });
  });

  it("preserves a genuine zero average when votes exist", () => {
    const movie = expectSuccess(parseTmdbMovieSummary(
      { ...summaryFixture, vote_average: 0, vote_count: 2 },
      "en",
    ));
    expect(movie.rating).toEqual({
      status: "rated",
      source: "tmdb",
      average: 0,
      voteCount: 2,
    });
  });
});

describe("credits and language provenance", () => {
  it("preserves multiple directors and cast without portraits in source order", () => {
    const credits = expectSuccess(parseTmdbMovieCredits(creditsFixture));
    expect(credits.directors.map(({ name }) => name)).toEqual([
      "First Director",
      "Second Director",
    ]);
    expect(credits.cast.map(({ name }) => name)).toEqual([
      "Actor With Portrait",
      "Actor Without Portrait",
    ]);
    expect(credits.cast[1]).toMatchObject({
      id: "tmdb-person:102",
      character: null,
      order: 1,
      portrait: null,
    });
  });

  it("combines credits only when the movie identity matches", () => {
    const details = expectSuccess(parseTmdbMovieDetails(detailsFixture, { locale: "en" }));
    const credits = expectSuccess(parseTmdbMovieCredits(creditsFixture));
    expect(attachCreditsToMovieDetails(details, credits).directors).toHaveLength(2);
    expect(() => attachCreditsToMovieDetails(
      details,
      { ...credits, movie: { ...credits.movie, id: "tmdb:999" } },
    )).toThrow("same movie");
  });

  it("maps Poppi locales without assuming response text language", () => {
    expect(toTmdbLocale("en")).toBe("en-US");
    expect(toTmdbLocale("fr")).toBe("fr-FR");
    const movie = expectSuccess(parseTmdbMovieDetails(detailsFixture, { locale: "fr" }));
    expect(movie.language.requestedTmdbLocale).toBe("fr-FR");
    expect(movie.synopsis).toMatchObject({ source: "requested", language: null });
  });

  it("records an explicitly supplied English synopsis fallback", () => {
    const movie = expectSuccess(parseTmdbMovieDetails(
      { ...incompleteFixture, overview: null },
      { locale: "fr", englishSynopsisFallback: "Explicit English fallback." },
    ));
    expect(movie.synopsis).toEqual({
      text: "Explicit English fallback.",
      language: "en",
      source: "english-fallback",
    });
  });
});

describe("existing local movie compatibility", () => {
  it("adapts every local catalog movie without changing its identity or display data", () => {
    for (const movie of movieCatalog) {
      const summary = adaptLocalMovieToSummary(movie, "en");
      const details = adaptLocalMovieToDetails(movie, "en");
      const credits = adaptLocalMovieToCredits(movie);

      expect(summary.id).toBe(movie.id);
      expect(summary.title).toBe(movie.title);
      expect(summary.rating).toMatchObject({ source: "imdb", average: movie.imdbRating });
      expect(details.runtimeMinutes).toBe(movie.runtimeMinutes);
      expect(details.directors?.[0]?.name).toBe(movie.director);
      expect(credits.cast).toHaveLength(movie.actors?.length ?? 0);
    }
  });
});
