import { describe, expect, it } from "vitest";

import { formatMovieRating, getMovieArtworkConfiguration } from "@/lib/movies/movie-artwork-state";
import type { Artwork } from "@/types/movie-contracts";

const poster = { source: "tmdb" as const, path: "/poster.jpg", url: "https://image.tmdb.org/t/p/w500/poster.jpg" };
const backdrop = { source: "tmdb" as const, path: "/backdrop.jpg", url: "https://image.tmdb.org/t/p/w1280/backdrop.jpg" };

describe("movie artwork configuration", () => {
  it.each([
    [{ poster, backdrop }, "hybrid"],
    [{ poster: null, backdrop }, "backdrop-only"],
    [{ poster, backdrop: null }, "ambient"],
    [{ poster: null, backdrop: null }, "missing"],
  ] as const)("selects %s as %s", (artwork, expected) => {
    expect(getMovieArtworkConfiguration(artwork as Artwork)).toBe(expected);
  });

  it("moves from hybrid through each resilient failure state", () => {
    const artwork: Artwork = { poster, backdrop };
    expect(getMovieArtworkConfiguration(artwork, new Set([backdrop.url]))).toBe("ambient");
    expect(getMovieArtworkConfiguration(artwork, new Set([poster.url]))).toBe("backdrop-only");
    expect(getMovieArtworkConfiguration(artwork, new Set([poster.url, backdrop.url]))).toBe("missing");
  });

  it("formats rating decimals with the active locale", () => {
    expect(formatMovieRating(8.5, "en")).toBe("8.5");
    expect(formatMovieRating(8.5, "fr")).toBe("8,5");
  });
});
