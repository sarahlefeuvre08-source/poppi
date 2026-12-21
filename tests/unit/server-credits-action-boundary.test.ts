import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import creditsFixture from "../fixtures/tmdb/movie-credits.complete.json";

import { retryMovieCreditsAtBoundary } from "@/lib/movies/server-credits-action-boundary";
import type { RemoteMovieCreditsSource } from "@/lib/movies/movie-page-data";
import { createServerMovieCreditsSource } from "@/lib/movies/server-movie-page-data";
import {
  controlledLiveValidation,
  getControlledLiveAttemptCount,
  resetControlledLiveBudgetForTests,
} from "@/lib/tmdb/server/controlled-live-validation";
import { createTmdbServerClient } from "@/lib/tmdb/server/client";
import type { MovieCredits } from "@/types/movie-contracts";

const syntheticToken = "synthetic-test-token-not-secret";

function jsonResponse(payload: unknown) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function emptyCreditsWithDirector(): MovieCredits {
  return {
    movie: { id: "tmdb:157336", source: "tmdb", sourceId: "157336" },
    directors: [{
      id: "tmdb-person:1",
      source: "tmdb",
      sourceId: "1",
      name: "Synthetic Director",
    }],
    cast: [],
  };
}

function source(result: Awaited<ReturnType<RemoteMovieCreditsSource["getMovieCredits"]>>) {
  return {
    getMovieCredits: vi.fn(async () => result),
  } satisfies RemoteMovieCreditsSource;
}

function controlledSourceFactory(fetch: ReturnType<typeof vi.fn>) {
  return () => createServerMovieCreditsSource(createTmdbServerClient({
    fetch: fetch as typeof globalThis.fetch,
    readAccessToken: () => syntheticToken,
  }));
}

describe("Credits retry callable boundary", () => {
  beforeEach(() => {
    process.env[controlledLiveValidation.environmentVariable] = "";
    resetControlledLiveBudgetForTests();
  });

  afterEach(() => {
    delete process.env[controlledLiveValidation.environmentVariable];
    resetControlledLiveBudgetForTests();
  });

  it.each([
    ["tmdb:nope", "en"],
    ["tmdb:0157336", "en"],
    ["tmdb:157336", "es"],
    [157336, "en"],
  ])("rejects invalid boundary input %j / %j before source access", async (movieId, locale) => {
    const remote = source({ ok: true, data: emptyCreditsWithDirector() });
    await expect(
      retryMovieCreditsAtBoundary(movieId, locale, () => remote),
    ).resolves.toEqual({ status: "failure", reason: "temporarily-unavailable" });
    expect(remote.getMovieCredits).not.toHaveBeenCalled();
  });

  it("invokes only Credits for a valid request and preserves an empty cast's directors", async () => {
    const remote = source({ ok: true, data: emptyCreditsWithDirector() });
    const result = await retryMovieCreditsAtBoundary("tmdb:157336", "fr", () => remote);

    expect(remote.getMovieCredits).toHaveBeenCalledWith({ tmdbId: 157336, locale: "fr" });
    expect(result).toMatchObject({
      status: "empty",
      credits: { cast: [], directors: [{ name: "Synthetic Director" }] },
    });
  });

  it("returns a sanitized upstream failure distinct from empty success", async () => {
    const result = await retryMovieCreditsAtBoundary(
      "tmdb:157336",
      "en",
      () => source({ ok: false, reason: "configuration-error" }),
    );
    expect(result).toEqual({ status: "failure", reason: "configuration-error" });
  });

  it("rejects controlled-validation scope before network access", async () => {
    process.env[controlledLiveValidation.environmentVariable] = "1";
    resetControlledLiveBudgetForTests();
    const fetch = vi.fn(async () => jsonResponse(creditsFixture));

    const result = await retryMovieCreditsAtBoundary(
      "tmdb:4242",
      "en",
      controlledSourceFactory(fetch),
    );
    expect(result).toEqual({ status: "failure", reason: "temporarily-unavailable" });
    expect(fetch).not.toHaveBeenCalled();
    expect(getControlledLiveAttemptCount()).toBe(0);
  });

  it("fails closed when the controlled-validation opt-in is malformed", async () => {
    process.env[controlledLiveValidation.environmentVariable] = "true";
    resetControlledLiveBudgetForTests();
    const fetch = vi.fn(async () => jsonResponse(creditsFixture));

    const result = await retryMovieCreditsAtBoundary(
      "tmdb:157336",
      "en",
      controlledSourceFactory(fetch),
    );
    expect(result).toEqual({ status: "failure", reason: "temporarily-unavailable" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("counts every actual retry attempt against the controlled budget", async () => {
    process.env[controlledLiveValidation.environmentVariable] = "1";
    resetControlledLiveBudgetForTests();
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const fixture = { ...creditsFixture, id: 157336 };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(jsonResponse(fixture));

    const result = await retryMovieCreditsAtBoundary(
      "tmdb:157336",
      "en",
      controlledSourceFactory(fetch),
    );
    expect(result.status).toBe("success");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(getControlledLiveAttemptCount()).toBe(2);
  });

  it("atomically limits concurrent independent clients to eight actual attempts", async () => {
    process.env[controlledLiveValidation.environmentVariable] = "1";
    resetControlledLiveBudgetForTests();
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const fixture = { ...creditsFixture, id: 157336 };
    const fetch = vi.fn(async () => jsonResponse(fixture));

    const results = await Promise.all(
      Array.from({ length: 9 }, () =>
        retryMovieCreditsAtBoundary(
          "tmdb:157336",
          "en",
          controlledSourceFactory(fetch),
        ),
      ),
    );

    expect(fetch).toHaveBeenCalledTimes(8);
    expect(getControlledLiveAttemptCount()).toBe(8);
    expect(results.filter((result) => result.status === "success")).toHaveLength(8);
    expect(results.filter((result) => result.status === "failure")).toEqual([
      { status: "failure", reason: "temporarily-unavailable" },
    ]);
  });
});
