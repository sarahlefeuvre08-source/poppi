import { describe, expect, it, vi } from "vitest";

import syntheticAliases from "../fixtures/identity/movie-aliases.synthetic.json";
import { createMovieAliasRegistry } from "@/lib/movies/movie-aliases";
import type { SavedMovieSnapshot } from "@/lib/movies/movie-library-contracts";
import {
  createMovieResolver,
  type RemoteMovieDetailsSource,
} from "@/lib/movies/movie-resolver";
import type { MovieDataSource } from "@/lib/movies/movie-source";
import { createServerMovieDetailsSource } from "@/lib/movies/server-movie-resolver";
import type { MovieDetails } from "@/types/movie-contracts";
import type { Movie } from "@/types/movie";

const aliases = createMovieAliasRegistry(syntheticAliases);

const localMovie: Movie = {
  id: "fixture-local-alpha",
  source: "local",
  sourceId: "fixture-local-alpha",
  title: "Local fixture",
  year: 2001,
  runtime: "1h30",
  runtimeMinutes: 90,
  director: "Fixture Director",
  countries: ["US"],
  genres: ["drama"],
  recommendationTags: [],
  imdbRating: 7,
  posterSrc: "/fixture.jpg",
};

function remoteDetails(id = 101): MovieDetails {
  return {
    kind: "details",
    id: `tmdb:${id}`,
    source: "tmdb",
    sourceId: String(id),
    title: "Remote fixture",
    originalTitle: "Remote fixture",
    year: 2001,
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
  };
}

function localSource(movie: Movie | null = localMovie): MovieDataSource {
  return {
    async listMovies() {
      return movie ? [movie] : [];
    },
    async getMovieById(id) {
      return movie?.id === id ? movie : undefined;
    },
    async searchMovies() {
      return movie ? [movie] : [];
    },
  };
}

function remoteSource(
  result: Awaited<ReturnType<RemoteMovieDetailsSource["getMovieDetails"]>> = {
    ok: true,
    data: remoteDetails(),
  },
) {
  return {
    getMovieDetails: vi.fn(async () => result),
  } satisfies RemoteMovieDetailsSource;
}

function savedSnapshot(): SavedMovieSnapshot {
  return {
    canonicalId: "fixture-local-alpha",
    identity: { id: "tmdb:101", source: "tmdb", sourceId: "101" },
    title: "Last approved title",
    year: 2001,
    artwork: null,
    language: {
      requestedLocale: "en",
      requestedTmdbLocale: "en-US",
      originalLanguage: "en",
      titleSource: "localized",
    },
    refreshedAt: "2026-12-16T12:00:00.000Z",
  };
}

function preAbortedSignal() {
  const controller = new AbortController();
  controller.abort();
  return controller.signal;
}

describe("composite movie resolver", () => {
  it("uses local-first compatibility without an unnecessary remote request", async () => {
    const remote = remoteSource();
    const resolve = createMovieResolver({ aliases, localSource: localSource(), remoteSource: remote });
    const result = await resolve({ movieId: "tmdb:101", locale: "en" });
    expect(result).toMatchObject({
      status: "resolved",
      requestedId: "tmdb:101",
      canonicalId: "fixture-local-alpha",
      resolvedBy: "local",
      movie: { id: "fixture-local-alpha", title: "Local fixture" },
    });
    expect(remote.getMovieDetails).not.toHaveBeenCalled();
  });

  it("resolves a direct TMDB identity through the injected remote source", async () => {
    const remote = remoteSource({ ok: true, data: remoteDetails(303) });
    const resolve = createMovieResolver({ aliases, localSource: localSource(), remoteSource: remote });
    const result = await resolve({ movieId: "tmdb:303", locale: "fr" });
    expect(result).toMatchObject({
      status: "resolved",
      canonicalId: "tmdb:303",
      resolvedBy: "tmdb",
      movie: { id: "tmdb:303" },
    });
    expect(remote.getMovieDetails).toHaveBeenCalledWith({
      tmdbId: 303,
      locale: "fr",
      signal: undefined,
    });
  });

  it("supports explicit remote-first metadata selection without changing canonical ID", async () => {
    const remote = remoteSource();
    const resolve = createMovieResolver({ aliases, localSource: localSource(), remoteSource: remote });
    const result = await resolve({
      movieId: "fixture-local-alpha",
      locale: "en",
      preference: "remote-first",
    });
    expect(result).toMatchObject({
      status: "resolved",
      requestedId: "fixture-local-alpha",
      canonicalId: "fixture-local-alpha",
      resolvedBy: "tmdb",
      movie: { id: "tmdb:101" },
    });
  });

  it("falls back to local metadata when remote-first lookup is missing", async () => {
    const resolve = createMovieResolver({
      aliases,
      localSource: localSource(),
      remoteSource: remoteSource({ ok: false, reason: "not-found" }),
    });
    await expect(
      resolve({
        movieId: "tmdb:101",
        locale: "en",
        preference: "remote-first",
      }),
    ).resolves.toMatchObject({ status: "resolved", resolvedBy: "local" });
  });

  it("rejects malformed TMDB identities before any source access", async () => {
    const local = localSource();
    const remote = remoteSource();
    const localLookup = vi.spyOn(local, "getMovieById");
    const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });
    await expect(resolve({ movieId: "tmdb:01", locale: "en" })).resolves.toEqual({
      status: "invalid",
      requestedId: "tmdb:01",
      reason: "malformed-tmdb-id",
    });
    expect(localLookup).not.toHaveBeenCalled();
    expect(remote.getMovieDetails).not.toHaveBeenCalled();
  });

  it("keeps malformed-request precedence when its signal is already aborted", async () => {
    const local = localSource();
    const remote = remoteSource();
    const localLookup = vi.spyOn(local, "getMovieById");
    const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });
    await expect(
      resolve({ movieId: "tmdb:01", locale: "en", signal: preAbortedSignal() }),
    ).resolves.toEqual({
      status: "invalid",
      requestedId: "tmdb:01",
      reason: "malformed-tmdb-id",
    });
    expect(localLookup).not.toHaveBeenCalled();
    expect(remote.getMovieDetails).not.toHaveBeenCalled();
  });

  it("represents unknown local IDs explicitly instead of deleting them", async () => {
    const resolve = createMovieResolver({ aliases, localSource: localSource(null) });
    await expect(
      resolve({ movieId: "unknown-recovery-id", locale: "en" }),
    ).resolves.toEqual({
      status: "unresolved",
      requestedId: "unknown-recovery-id",
      canonicalId: "unknown-recovery-id",
      reason: "local-not-found",
      snapshot: null,
    });
  });

  it("preserves the last approved snapshot on temporary remote failure", async () => {
    const snapshot = {
      ...savedSnapshot(),
      canonicalId: "tmdb:303",
      identity: { id: "tmdb:303", source: "tmdb" as const, sourceId: "303" },
    };
    const resolve = createMovieResolver({
      aliases,
      localSource: localSource(null),
      remoteSource: remoteSource({ ok: false, reason: "temporarily-unavailable" }),
    });
    await expect(
      resolve({ movieId: "tmdb:303", locale: "en", snapshot }),
    ).resolves.toEqual({
      status: "unresolved",
      requestedId: "tmdb:303",
      canonicalId: "tmdb:303",
      reason: "temporarily-unavailable",
      snapshot,
    });
  });

  it("distinguishes a missing remote record from a temporary failure", async () => {
    const resolve = createMovieResolver({
      aliases,
      localSource: localSource(null),
      remoteSource: remoteSource({ ok: false, reason: "not-found" }),
    });
    await expect(resolve({ movieId: "tmdb:303", locale: "en" })).resolves.toEqual({
      status: "unresolved",
      requestedId: "tmdb:303",
      canonicalId: "tmdb:303",
      reason: "remote-not-found",
      snapshot: null,
    });
  });

  it("does not accept metadata for a different remote identity", async () => {
    const resolve = createMovieResolver({
      aliases,
      localSource: localSource(null),
      remoteSource: remoteSource({ ok: true, data: remoteDetails(404) }),
    });
    await expect(resolve({ movieId: "tmdb:303", locale: "en" })).resolves.toMatchObject({
      status: "unresolved",
      canonicalId: "tmdb:303",
      reason: "temporarily-unavailable",
    });
  });

  it("preserves cancellation instead of trying another source", async () => {
    const remote = remoteSource({ ok: false, reason: "cancelled" });
    const local = localSource();
    const localLookup = vi.spyOn(local, "getMovieById");
    const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });
    await expect(
      resolve({
        movieId: "tmdb:101",
        locale: "en",
        preference: "remote-first",
      }),
    ).resolves.toMatchObject({ status: "unresolved", reason: "cancelled" });
    expect(localLookup).not.toHaveBeenCalled();
  });

  it.each([
    ["local-first", "tmdb:101"],
    ["remote-first", "fixture-local-alpha"],
    ["requested-source-first", "fixture-local-alpha"],
    ["requested-source-first", "tmdb:101"],
  ] as const)(
    "short-circuits an already-aborted %s request for %s",
    async (preference, movieId) => {
      const local = localSource();
      const remote = remoteSource();
      const localLookup = vi.spyOn(local, "getMovieById");
      const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });

      await expect(
        resolve({ movieId, locale: "en", preference, signal: preAbortedSignal() }),
      ).resolves.toEqual({
        status: "unresolved",
        requestedId: movieId,
        canonicalId: "fixture-local-alpha",
        reason: "cancelled",
        snapshot: null,
      });
      expect(localLookup).not.toHaveBeenCalled();
      expect(remote.getMovieDetails).not.toHaveBeenCalled();
    },
  );

  it("discards a local result when cancellation occurs during the await", async () => {
    const controller = new AbortController();
    let release!: (movie: Movie | undefined) => void;
    const local: MovieDataSource = {
      async listMovies() {
        return [];
      },
      getMovieById: vi.fn(
        () => new Promise<Movie | undefined>((resolve) => { release = resolve; }),
      ),
      async searchMovies() {
        return [];
      },
    };
    const remote = remoteSource();
    const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });
    const pending = resolve({
      movieId: "fixture-local-alpha",
      locale: "en",
      signal: controller.signal,
    });

    controller.abort();
    release(localMovie);
    await expect(pending).resolves.toMatchObject({
      status: "unresolved",
      reason: "cancelled",
    });
    expect(remote.getMovieDetails).not.toHaveBeenCalled();
  });

  it("discards a remote result when cancellation occurs during the await", async () => {
    const controller = new AbortController();
    let release!: (result: Awaited<ReturnType<RemoteMovieDetailsSource["getMovieDetails"]>>) => void;
    const local = localSource();
    const localLookup = vi.spyOn(local, "getMovieById");
    const remote: RemoteMovieDetailsSource = {
      getMovieDetails: vi.fn(
        () => new Promise<Awaited<ReturnType<RemoteMovieDetailsSource["getMovieDetails"]>>>(
          (resolve) => { release = resolve; },
        ),
      ),
    };
    const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });
    const pending = resolve({
      movieId: "tmdb:101",
      locale: "en",
      preference: "remote-first",
      signal: controller.signal,
    });

    controller.abort();
    release({ ok: true, data: remoteDetails() });
    await expect(pending).resolves.toMatchObject({
      status: "unresolved",
      reason: "cancelled",
    });
    expect(localLookup).not.toHaveBeenCalled();
  });

  it("stops between candidates when cancellation occurs after a missing local result", async () => {
    const controller = new AbortController();
    const local = localSource(null);
    const localLookup = vi
      .spyOn(local, "getMovieById")
      .mockImplementation(async () => {
        controller.abort();
        return undefined;
      });
    const remote = remoteSource();
    const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });

    await expect(
      resolve({ movieId: "tmdb:101", locale: "en", signal: controller.signal }),
    ).resolves.toMatchObject({ status: "unresolved", reason: "cancelled" });
    expect(localLookup).toHaveBeenCalledTimes(1);
    expect(remote.getMovieDetails).not.toHaveBeenCalled();
  });

  it("preserves an alias-equivalent snapshot on failure", async () => {
    const snapshot = savedSnapshot();
    const resolve = createMovieResolver({
      aliases,
      localSource: localSource(null),
      remoteSource: remoteSource({ ok: false, reason: "temporarily-unavailable" }),
    });
    await expect(resolve({ movieId: "tmdb:101", locale: "en", snapshot })).resolves.toMatchObject({
      status: "unresolved",
      canonicalId: "fixture-local-alpha",
      snapshot,
    });
  });

  it.each([
    [
      "unrelated canonical identity",
      { ...savedSnapshot(), canonicalId: "tmdb:303", identity: { id: "tmdb:303", source: "tmdb" as const, sourceId: "303" } },
      "snapshot-request-mismatch",
    ],
    [
      "unrelated metadata source identity",
      { ...savedSnapshot(), identity: { id: "tmdb:202", source: "tmdb" as const, sourceId: "202" } },
      "snapshot-identity-mismatch",
    ],
    [
      "structurally invalid snapshot",
      { ...savedSnapshot(), refreshedAt: "not-a-timestamp" },
      "invalid-snapshot-structure",
    ],
  ])("omits an %s with an explicit diagnostic", async (_label, snapshot, code) => {
    const original = structuredClone(snapshot);
    const resolve = createMovieResolver({
      aliases,
      localSource: localSource(null),
      remoteSource: remoteSource({ ok: false, reason: "temporarily-unavailable" }),
    });
    await expect(
      resolve({
        movieId: "tmdb:101",
        locale: "en",
        snapshot: snapshot as SavedMovieSnapshot,
      }),
    ).resolves.toMatchObject({
      status: "unresolved",
      canonicalId: "fixture-local-alpha",
      reason: "temporarily-unavailable",
      snapshot: null,
      snapshotDiagnostic: { code },
    });
    expect(snapshot).toEqual(original);
  });

  it("does not infer snapshot equivalence from a matching title", async () => {
    const snapshot = {
      ...savedSnapshot(),
      canonicalId: "unverified-b",
      identity: { id: "unverified-b", source: "local" as const, sourceId: "unverified-b" },
      title: localMovie.title,
    };
    const resolve = createMovieResolver({ aliases, localSource: localSource(null) });
    await expect(
      resolve({ movieId: "unverified-a", locale: "en", snapshot }),
    ).resolves.toMatchObject({
      status: "unresolved",
      reason: "local-not-found",
      snapshot: null,
      snapshotDiagnostic: { code: "snapshot-request-mismatch" },
    });
  });

  it("reports an invalid snapshot without blocking successful metadata", async () => {
    const snapshot = {
      ...savedSnapshot(),
      canonicalId: "tmdb:303",
      identity: { id: "tmdb:303", source: "tmdb" as const, sourceId: "303" },
    };
    const resolve = createMovieResolver({ aliases, localSource: localSource() });
    await expect(
      resolve({ movieId: "fixture-local-alpha", locale: "en", snapshot }),
    ).resolves.toMatchObject({
      status: "resolved",
      resolvedBy: "local",
      snapshotDiagnostic: { code: "snapshot-request-mismatch" },
    });
  });

  it("does not return unrelated snapshot metadata when cancelled", async () => {
    const snapshot = {
      ...savedSnapshot(),
      canonicalId: "tmdb:303",
      identity: { id: "tmdb:303", source: "tmdb" as const, sourceId: "303" },
    };
    const resolve = createMovieResolver({ aliases, localSource: localSource() });
    await expect(
      resolve({
        movieId: "fixture-local-alpha",
        locale: "en",
        snapshot,
        signal: preAbortedSignal(),
      }),
    ).resolves.toMatchObject({
      status: "unresolved",
      reason: "cancelled",
      snapshot: null,
      snapshotDiagnostic: { code: "snapshot-request-mismatch" },
    });
  });

  it("uses registry order within a requested local source category", async () => {
    const orderedAliases = createMovieAliasRegistry([
      {
        canonicalId: "fixture-local-alpha",
        aliases: ["fixture-local-alpha", "fixture-local-beta", "tmdb:101"],
      },
    ]);
    const calls: string[] = [];
    const beta = { ...localMovie, id: "fixture-local-beta", sourceId: "fixture-local-beta" };
    const local: MovieDataSource = {
      async listMovies() { return [beta]; },
      async getMovieById(id) {
        calls.push(`local:${id}`);
        return id === beta.id ? beta : undefined;
      },
      async searchMovies() { return [beta]; },
    };
    const remote = remoteSource();
    const resolve = createMovieResolver({ aliases: orderedAliases, localSource: local, remoteSource: remote });
    const result = await resolve({
      movieId: "fixture-local-beta",
      locale: "en",
      preference: "requested-source-first",
    });
    expect(result).toMatchObject({ status: "resolved", movie: { id: "fixture-local-beta" } });
    expect(calls).toEqual(["local:fixture-local-alpha", "local:fixture-local-beta"]);
    expect(remote.getMovieDetails).not.toHaveBeenCalled();
  });

  it("uses the requested TMDB source category before local aliases", async () => {
    const calls: string[] = [];
    const local = localSource();
    vi.spyOn(local, "getMovieById").mockImplementation(async (id) => {
      calls.push(`local:${id}`);
      return localMovie;
    });
    const remote: RemoteMovieDetailsSource = {
      getMovieDetails: vi.fn(async ({ tmdbId }): Promise<
        Awaited<ReturnType<RemoteMovieDetailsSource["getMovieDetails"]>>
      > => {
        calls.push(`remote:${tmdbId}`);
        return { ok: true, data: remoteDetails(tmdbId) };
      }),
    };
    const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });
    await expect(
      resolve({ movieId: "tmdb:101", locale: "en", preference: "requested-source-first" }),
    ).resolves.toMatchObject({ status: "resolved", resolvedBy: "tmdb" });
    expect(calls).toEqual(["remote:101"]);
  });

  it("falls through a missing local alias to verified remote metadata", async () => {
    const local = localSource(null);
    const remote = remoteSource();
    const resolve = createMovieResolver({ aliases, localSource: local, remoteSource: remote });
    await expect(resolve({ movieId: "tmdb:101", locale: "en" })).resolves.toMatchObject({
      status: "resolved",
      resolvedBy: "tmdb",
    });
    expect(remote.getMovieDetails).toHaveBeenCalledTimes(1);
  });

  it("falls back from a temporary remote failure to verified local metadata", async () => {
    const remote = remoteSource({ ok: false, reason: "temporarily-unavailable" });
    const resolve = createMovieResolver({ aliases, localSource: localSource(), remoteSource: remote });
    await expect(
      resolve({ movieId: "tmdb:101", locale: "en", preference: "remote-first" }),
    ).resolves.toMatchObject({ status: "resolved", resolvedBy: "local" });
    expect(remote.getMovieDetails).toHaveBeenCalledTimes(1);
  });

  it("keeps identity stable across locale changes", async () => {
    const resolve = createMovieResolver({ aliases, localSource: localSource() });
    const [english, french] = await Promise.all([
      resolve({ movieId: "tmdb:101", locale: "en" }),
      resolve({ movieId: "tmdb:101", locale: "fr" }),
    ]);
    expect(english.status === "resolved" && english.canonicalId).toBe(
      french.status === "resolved" && french.canonicalId,
    );
  });
});

describe("server movie resolver adapter", () => {
  it("maps sanitized TMDB client results without adding retries", async () => {
    const client = {
      getMovieDetails: vi.fn(async () => ({ ok: true as const, data: remoteDetails(303) })),
      getMovieCredits: vi.fn(),
    };
    const source = createServerMovieDetailsSource(client);
    await expect(source.getMovieDetails({ tmdbId: 303, locale: "fr" })).resolves.toEqual({
      ok: true,
      data: remoteDetails(303),
    });
    expect(client.getMovieDetails).toHaveBeenCalledTimes(1);
    expect(client.getMovieDetails).toHaveBeenCalledWith({
      movieId: 303,
      locale: "fr-FR",
      signal: undefined,
    });
  });

  it.each([
    [
      "not_found",
      { code: "not_found" as const, message: "The requested movie was not found." },
      "not-found",
    ],
    [
      "cancelled",
      { code: "cancelled" as const, message: "The movie request was cancelled." },
      "cancelled",
    ],
    [
      "misconfigured",
      { code: "misconfigured" as const, message: "The movie service is not configured." },
      "temporarily-unavailable",
    ],
  ])("maps sanitized %s failures", async (_code, error, expectedReason) => {
    const client = {
      getMovieDetails: vi.fn(async () => ({ ok: false as const, error })),
      getMovieCredits: vi.fn(),
    };
    const source = createServerMovieDetailsSource(client);
    await expect(source.getMovieDetails({ tmdbId: 303, locale: "en" })).resolves.toEqual({
      ok: false,
      reason: expectedReason,
    });
    expect(client.getMovieDetails).toHaveBeenCalledTimes(1);
  });
});
