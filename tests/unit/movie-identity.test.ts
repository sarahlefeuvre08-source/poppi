import { describe, expect, it } from "vitest";

import { movieCatalog } from "@/data/movies";
import {
  createLocalMovieIdentity,
  createTmdbMovieIdentity,
  getTmdbId,
  isTmdbMovieId,
} from "@/lib/movies/movie-identity";

describe("movie identity", () => {
  it("preserves every existing legacy local ID", () => {
    for (const movie of movieCatalog) {
      expect(createLocalMovieIdentity(movie.id)).toEqual({
        id: movie.id,
        source: "local",
        sourceId: movie.id,
      });
      expect(movie.source).toBe("local");
      expect(movie.sourceId).toBe(movie.id);
    }
  });

  it("creates and extracts a namespaced TMDB identity", () => {
    expect(createTmdbMovieIdentity(530385)).toEqual({
      id: "tmdb:530385",
      source: "tmdb",
      sourceId: "530385",
    });
    expect(isTmdbMovieId("tmdb:530385")).toBe(true);
    expect(getTmdbId("tmdb:530385")).toBe(530385);
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN])(
    "rejects invalid TMDB source ID %s",
    (id) => {
      expect(() => createTmdbMovieIdentity(id)).toThrow(TypeError);
    },
  );

  it.each(["local-id", "tmdb:", "tmdb:abc", "tmdb:0", "tmdb:-2", "tmdb:1.5"])(
    "does not extract malformed namespaced ID %s",
    (id) => {
      expect(getTmdbId(id)).toBeUndefined();
    },
  );
});
