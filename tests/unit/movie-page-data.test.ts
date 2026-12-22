import { describe, expect, it, vi } from "vitest";

import { loadMoviePageData, type RemoteCreditsResult } from "@/lib/movies/movie-page-data";
import type { MovieResolution, RemoteMovieDetailsSource } from "@/lib/movies/movie-resolver";
import type { MovieDataSource } from "@/lib/movies/movie-source";
import type { Movie } from "@/types/movie";
import type { MovieCredits, MovieDetails } from "@/types/movie-contracts";

const localMovie: Movie = {
  id: "local-fixture",
  source: "local",
  sourceId: "local-fixture",
  title: "Local fixture",
  year: 2000,
  runtime: "1h30",
  runtimeMinutes: 90,
  director: "Local Director",
  countries: ["US"],
  genres: ["drama"],
  recommendationTags: [],
  imdbRating: 7.4,
  posterSrc: "/fixture.jpg",
  actors: [{ name: "Actor", character: "Character", imageSrc: "/actor.jpg" }],
};

function details(id: string, source: "local" | "tmdb" = "tmdb"): MovieDetails {
  const sourceId = source === "tmdb" ? id.replace("tmdb:", "") : id;
  return {
    kind: "details",
    id,
    source,
    sourceId,
    title: "Fixture",
    originalTitle: "Fixture",
    year: null,
    genres: [],
    artwork: { poster: null, backdrop: null },
    rating: { status: "missing" },
    language: {
      requestedLocale: "en",
      requestedTmdbLocale: "en-US",
      originalLanguage: null,
      titleSource: "localized",
    },
    runtimeMinutes: null,
    synopsis: null,
    directors: null,
    productionCountries: [],
  };
}

function credits(
  id = "tmdb:101",
  options: { cast?: MovieCredits["cast"]; directors?: MovieCredits["directors"] } = {},
): MovieCredits {
  return {
    movie: { id, source: "tmdb", sourceId: id.replace("tmdb:", "") },
    directors: options.directors ?? [],
    cast: options.cast ?? [],
  };
}

function source(movie: Movie | undefined): MovieDataSource {
  return {
    listMovies: async () => (movie ? [movie] : []),
    getMovieById: async (id) => movie?.id === id ? movie : undefined,
    searchMovies: async () => (movie ? [movie] : []),
  };
}

function dependencies(
  resolution: MovieResolution,
  remoteCredits: RemoteCreditsResult = { ok: true, data: credits() },
) {
  const getMovieDetails = vi.fn<RemoteMovieDetailsSource["getMovieDetails"]>(
    async () => ({ ok: false as const, reason: "temporarily-unavailable" as const }),
  );
  const remoteDetailsSource = { getMovieDetails };
  return {
    resolveMovie: vi.fn(async () => resolution),
    localSource: source(localMovie),
    remoteDetailsSource,
    remoteCreditsSource: { getMovieCredits: vi.fn(async () => remoteCredits) },
  };
}

describe("movie page data", () => {
  it("preserves existing local details and adapts local credits without remote access", async () => {
    const deps = dependencies({
      status: "resolved",
      requestedId: localMovie.id,
      canonicalId: localMovie.id,
      movie: details(localMovie.id, "local"),
      resolvedBy: "local",
    });
    const result = await loadMoviePageData({ movieId: localMovie.id, locale: "en" }, deps);

    expect(result).toMatchObject({ status: "success", resolvedBy: "local" });
    expect(result.status === "success" && result.credits.status === "success" && result.credits.credits.cast[0]?.name).toBe("Actor");
    expect(deps.remoteCreditsSource.getMovieCredits).not.toHaveBeenCalled();
  });

  it("treats successful credits with both arrays empty as an empty cast", async () => {
    const deps = dependencies({
      status: "resolved",
      requestedId: "tmdb:101",
      canonicalId: "tmdb:101",
      movie: details("tmdb:101"),
      resolvedBy: "tmdb",
    });
    const result = await loadMoviePageData({ movieId: "tmdb:101", locale: "fr" }, deps);

    expect(result).toMatchObject({ status: "success", resolvedBy: "tmdb", credits: { status: "empty" } });
    expect(deps.remoteCreditsSource.getMovieCredits).toHaveBeenCalledWith({ tmdbId: 101, locale: "fr", signal: undefined });
  });

  it("hides an empty cast while preserving directors", async () => {
    const director = {
      id: "tmdb-person:1",
      source: "tmdb" as const,
      sourceId: "1",
      name: "Fixture Director",
    };
    const deps = dependencies(
      { status: "resolved", requestedId: "tmdb:101", canonicalId: "tmdb:101", movie: details("tmdb:101"), resolvedBy: "tmdb" },
      { ok: true, data: credits("tmdb:101", { directors: [director] }) },
    );

    const result = await loadMoviePageData({ movieId: "tmdb:101", locale: "en" }, deps);
    expect(result).toMatchObject({
      status: "success",
      credits: { status: "empty", credits: { directors: [director], cast: [] } },
    });
  });

  it("keeps a non-empty cast successful when no directors exist", async () => {
    const actor = {
      id: "tmdb-person:2",
      source: "tmdb" as const,
      sourceId: "2",
      name: "Fixture Actor",
      character: null,
      order: 0,
      portrait: null,
    };
    const result = await loadMoviePageData(
      { movieId: "tmdb:101", locale: "en" },
      dependencies(
        { status: "resolved", requestedId: "tmdb:101", canonicalId: "tmdb:101", movie: details("tmdb:101"), resolvedBy: "tmdb" },
        { ok: true, data: credits("tmdb:101", { cast: [actor] }) },
      ),
    );
    expect(result).toMatchObject({
      status: "success",
      credits: { status: "success", credits: { directors: [], cast: [actor] } },
    });
  });

  it.each([
    [{ status: "invalid", requestedId: "tmdb:nope", reason: "malformed-tmdb-id" }, "invalid-identity"],
    [{ status: "unresolved", requestedId: "missing", canonicalId: "missing", reason: "local-not-found", snapshot: null }, "not-found"],
    [{ status: "unresolved", requestedId: "tmdb:1", canonicalId: "tmdb:1", reason: "configuration-error", snapshot: null }, "configuration-error"],
    [{ status: "unresolved", requestedId: "tmdb:1", canonicalId: "tmdb:1", reason: "temporarily-unavailable", snapshot: null }, "temporarily-unavailable"],
    [{ status: "unresolved", requestedId: "tmdb:1", canonicalId: "tmdb:1", reason: "cancelled", snapshot: null }, "cancelled"],
  ] as const)("maps details outcome %# to %s", async (resolution, reason) => {
    const result = await loadMoviePageData(
      { movieId: resolution.requestedId, locale: "en" },
      dependencies(resolution as MovieResolution),
    );
    expect(result).toMatchObject({ status: "failure", reason });
  });

  it("does not invalidate successful details when credits temporarily fail", async () => {
    const result = await loadMoviePageData(
      { movieId: "tmdb:101", locale: "en" },
      dependencies(
        { status: "resolved", requestedId: "tmdb:101", canonicalId: "tmdb:101", movie: details("tmdb:101"), resolvedBy: "tmdb" },
        { ok: false, reason: "temporarily-unavailable" },
      ),
    );
    expect(result).toMatchObject({ status: "success", credits: { status: "failure", reason: "temporarily-unavailable" } });
  });

  it("requests only English details when a French remote synopsis is missing", async () => {
    const primary = details("tmdb:101");
    primary.language.requestedLocale = "fr";
    primary.language.requestedTmdbLocale = "fr-FR";
    const english = details("tmdb:101");
    english.synopsis = { text: "English synopsis", language: null, source: "requested" };
    const deps = dependencies({
      status: "resolved",
      requestedId: "tmdb:101",
      canonicalId: "tmdb:101",
      movie: primary,
      resolvedBy: "tmdb",
    });
    deps.remoteDetailsSource.getMovieDetails.mockResolvedValue({ ok: true, data: english });

    const result = await loadMoviePageData({ movieId: "tmdb:101", locale: "fr" }, deps);

    expect(deps.remoteDetailsSource.getMovieDetails).toHaveBeenCalledOnce();
    expect(deps.remoteDetailsSource.getMovieDetails).toHaveBeenCalledWith({ tmdbId: 101, locale: "en", signal: undefined });
    expect(deps.remoteCreditsSource.getMovieCredits).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      status: "success",
      details: { synopsis: { text: "English synopsis", language: "en", source: "english-fallback" } },
    });
  });

  it("does not request an English fallback when French synopsis exists", async () => {
    const primary = details("tmdb:101");
    primary.synopsis = { text: "Synopsis français", language: null, source: "requested" };
    const deps = dependencies({
      status: "resolved",
      requestedId: "tmdb:101",
      canonicalId: "tmdb:101",
      movie: primary,
      resolvedBy: "tmdb",
    });

    await loadMoviePageData({ movieId: "tmdb:101", locale: "fr" }, deps);

    expect(deps.remoteDetailsSource.getMovieDetails).not.toHaveBeenCalled();
  });

  it("does not request synopsis fallback for English details", async () => {
    const deps = dependencies({
      status: "resolved",
      requestedId: "tmdb:101",
      canonicalId: "tmdb:101",
      movie: details("tmdb:101"),
      resolvedBy: "tmdb",
    });

    await loadMoviePageData({ movieId: "tmdb:101", locale: "en" }, deps);

    expect(deps.remoteDetailsSource.getMovieDetails).not.toHaveBeenCalled();
  });

  it("keeps successful French details when the English synopsis fallback fails", async () => {
    const primary = details("tmdb:101");
    primary.title = "Titre français";
    const deps = dependencies({
      status: "resolved",
      requestedId: "tmdb:101",
      canonicalId: "tmdb:101",
      movie: primary,
      resolvedBy: "tmdb",
    });

    const result = await loadMoviePageData({ movieId: "tmdb:101", locale: "fr" }, deps);

    expect(result).toMatchObject({
      status: "success",
      details: { title: "Titre français", synopsis: null },
    });
    expect(deps.remoteCreditsSource.getMovieCredits).toHaveBeenCalledOnce();
  });

  it("ignores an English synopsis returned for a different movie identity", async () => {
    const primary = details("tmdb:101");
    const unrelated = details("tmdb:202");
    unrelated.synopsis = { text: "Wrong movie", language: "en", source: "requested" };
    const deps = dependencies({
      status: "resolved",
      requestedId: "tmdb:101",
      canonicalId: "tmdb:101",
      movie: primary,
      resolvedBy: "tmdb",
    });
    deps.remoteDetailsSource.getMovieDetails.mockResolvedValue({ ok: true, data: unrelated });

    const result = await loadMoviePageData({ movieId: "tmdb:101", locale: "fr" }, deps);

    expect(result).toMatchObject({ status: "success", details: { id: "tmdb:101", synopsis: null } });
  });
});
