// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import {
  MovieLibraryProvider,
  useMovieLibrary,
} from "@/components/providers/movie-library-provider";

const storageKey = "poppi-movie-library-v1";

function wrapper({ children }: { children: ReactNode }) {
  return <MovieLibraryProvider>{children}</MovieLibraryProvider>;
}

function storedLibrary() {
  return JSON.parse(window.localStorage.getItem(storageKey) ?? "{}");
}

describe("MovieLibraryProvider invariants", () => {
  beforeEach(() => window.localStorage.clear());

  it("normalizes favorites to watched and excludes watched movies from watchlist", async () => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        watchedIds: ["her"],
        watchlistIds: ["her", "the-truman-show", "unknown-watchlist-id"],
        favoriteIds: ["her", "the-truman-show"],
      }),
    );
    const { result } = renderHook(() => useMovieLibrary(), { wrapper });

    await waitFor(() => expect(result.current.isWatched("her")).toBe(true));
    expect(result.current.isFavorite("her")).toBe(true);
    expect(result.current.isInWatchlist("her")).toBe(false);
    expect(result.current.isFavorite("the-truman-show")).toBe(false);
    expect(result.current.isInWatchlist("the-truman-show")).toBe(true);
    expect(result.current.isInWatchlist("unknown-watchlist-id")).toBe(true);
  });

  it("marking watched removes watchlist membership and preserves unrelated IDs", async () => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        watchedIds: [],
        watchlistIds: ["the-truman-show", "unknown-watchlist-id"],
        favoriteIds: [],
      }),
    );
    const { result } = renderHook(() => useMovieLibrary(), { wrapper });
    await waitFor(() =>
      expect(result.current.isInWatchlist("the-truman-show")).toBe(true),
    );

    act(() => result.current.toggleWatched("the-truman-show"));

    expect(result.current.isWatched("the-truman-show")).toBe(true);
    expect(result.current.isInWatchlist("the-truman-show")).toBe(false);
    expect(storedLibrary().watchlistIds).toContain("unknown-watchlist-id");
  });

  it("removing watched status also removes favorite status", async () => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        watchedIds: ["her", "unknown-watched-id"],
        watchlistIds: [],
        favoriteIds: ["her"],
      }),
    );
    const { result } = renderHook(() => useMovieLibrary(), { wrapper });
    await waitFor(() => expect(result.current.isFavorite("her")).toBe(true));

    act(() => result.current.toggleWatched("her"));

    expect(result.current.isWatched("her")).toBe(false);
    expect(result.current.isFavorite("her")).toBe(false);
    expect(storedLibrary().watchedIds).toContain("unknown-watched-id");
  });

  it("does not favorite a movie that is not watched", async () => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ watchedIds: [], watchlistIds: [], favoriteIds: [] }),
    );
    const { result } = renderHook(() => useMovieLibrary(), { wrapper });
    await waitFor(() => expect(storedLibrary().watchedIds).toEqual([]));

    act(() => result.current.toggleFavorite("the-truman-show"));

    expect(result.current.isFavorite("the-truman-show")).toBe(false);
    expect(storedLibrary().favoriteIds).toEqual([]);
  });

  it("rejects remote-only personal action writes while preserving stored unknown IDs", async () => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ watchedIds: ["unknown-existing-id"], watchlistIds: [], favoriteIds: [] }),
    );
    const { result } = renderHook(() => useMovieLibrary(), { wrapper });
    await waitFor(() => expect(result.current.isWatched("unknown-existing-id")).toBe(true));

    act(() => result.current.toggleWatched("tmdb:157336"));
    act(() => result.current.toggleWatchlist("tmdb:157336"));
    act(() => result.current.toggleFavorite("tmdb:157336"));

    expect(result.current.isWatched("tmdb:157336")).toBe(false);
    expect(result.current.isInWatchlist("tmdb:157336")).toBe(false);
    expect(storedLibrary().watchedIds).toContain("unknown-existing-id");
  });
});
