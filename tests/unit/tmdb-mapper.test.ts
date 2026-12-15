import { describe, expect, it } from "vitest";

import completePayload from "../fixtures/tmdb/movie-details.complete.json";
import incompletePayload from "../fixtures/tmdb/movie-details.incomplete.json";

import {
  mapTmdbMovie,
  type TmdbMoviePayload,
} from "@/lib/movies/tmdb-mapper";

describe("current Phase 1 TMDB mapper", () => {
  it("maps supported complete metadata and keeps TMDB rating separate from IMDb", () => {
    const movie = mapTmdbMovie(completePayload as TmdbMoviePayload, {
      imageBaseUrl: "https://images.test/t/p",
      posterSize: "w500",
      profileSize: "w185",
      recommendationTags: ["funny", "tense"],
    });

    expect(movie).toMatchObject({
      id: "tmdb:4242",
      source: "tmdb",
      sourceId: "4242",
      title: "Fixture Movie",
      year: 2024,
      runtime: "2h05",
      runtimeMinutes: 125,
      director: "First Director",
      countries: ["US", "JP"],
      genres: ["comedy", "thriller"],
      recommendationTags: ["funny", "tense"],
      imdbRating: 0,
      posterSrc: "https://images.test/t/p/w500/fixture-poster.jpg",
      synopsis: "A synthetic movie used only by deterministic tests.",
      rating: { source: "tmdb", value: 7.6 },
    });
    expect(movie.actors).toEqual([
      {
        name: "Actor With Portrait",
        character: "Lead",
        imageSrc: "https://images.test/t/p/w185/actor.jpg",
      },
    ]);
    expect(movie.missingMetadata).toBeUndefined();
  });

  it("falls back to original title and records missing metadata", () => {
    const movie = mapTmdbMovie(incompletePayload as TmdbMoviePayload);

    expect(movie.title).toBe("Synthetic Original");
    expect(movie.year).toBe(0);
    expect(movie.runtime).toBe("");
    expect(movie.runtimeMinutes).toBe(0);
    expect(movie.director).toBe("");
    expect(movie.countries).toEqual([]);
    expect(movie.genres).toEqual([]);
    expect(movie.posterSrc).toBe("");
    expect(movie.rating).toBeUndefined();
    expect(movie.actors).toBeUndefined();
    expect(movie.missingMetadata).toEqual([
      "year",
      "runtime",
      "director",
      "countries",
      "genres",
      "rating",
      "poster",
      "synopsis",
    ]);
  });

  it("uses a configured poster fallback without claiming poster metadata is missing", () => {
    const movie = mapTmdbMovie(incompletePayload as TmdbMoviePayload, {
      fallbackPosterSrc: "/assets/fallback.jpg",
    });

    expect(movie.posterSrc).toBe("/assets/fallback.jpg");
    expect(movie.missingMetadata).not.toContain("poster");
  });

  it("documents temporary mapper limitations without changing production behavior", () => {
    const movie = mapTmdbMovie(completePayload as TmdbMoviePayload);

    // TMDB-004 will preserve multiple directors, unknown country codes and actors
    // without portraits. These assertions describe only the current Phase 1 mapper.
    expect(movie.director).toBe("First Director");
    expect(movie.countries).not.toContain("ZZ");
    expect(movie.actors?.map((actor) => actor.name)).not.toContain(
      "Actor Without Portrait",
    );
  });
});
