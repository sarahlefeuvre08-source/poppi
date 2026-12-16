import { describe, expect, it } from "vitest";

import { movieCatalog } from "@/data/movies";
import {
  createLocalMovieIdentity,
  createTmdbMovieIdentity,
  getTmdbId,
  hasTmdbMovieIdPrefix,
  isTmdbMovieId,
  parseMovieIdentity,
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

  it.each([
    "tmdb:+1",
    "tmdb: 1",
    "tmdb:1 ",
    "tmdb:01",
    "tmdb:1e2",
    "tmdb:0x10",
    "tmdb:1\n",
    `tmdb:${Number.MAX_SAFE_INTEGER + 1}`,
  ])("strictly rejects non-canonical TMDB identity %j", (id) => {
    expect(hasTmdbMovieIdPrefix(id)).toBe(true);
    expect(isTmdbMovieId(id)).toBe(false);
    expect(getTmdbId(id)).toBeUndefined();
    expect(parseMovieIdentity(id)).toEqual({
      valid: false,
      id,
      reason: "malformed-tmdb-id",
    });
  });

  it("keeps prefix classification separate from strict parsing", () => {
    expect(hasTmdbMovieIdPrefix("tmdb:not-valid")).toBe(true);
    expect(isTmdbMovieId("tmdb:not-valid")).toBe(false);
    expect(parseMovieIdentity("unknown-recovery-id")).toEqual({
      valid: true,
      identity: {
        id: "unknown-recovery-id",
        source: "local",
        sourceId: "unknown-recovery-id",
      },
    });
  });
});
