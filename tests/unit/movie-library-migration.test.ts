import { describe, expect, it } from "vitest";

import syntheticAliases from "../fixtures/identity/movie-aliases.synthetic.json";
import { createMovieAliasRegistry } from "@/lib/movies/movie-aliases";
import {
  savedMovieSnapshotSchema,
  storedMovieLibraryV2Schema,
  type SavedMovieSnapshot,
} from "@/lib/movies/movie-library-contracts";
import {
  canonicalizeTasteProfileMovieIds,
  migrateMovieLibraryToV2,
} from "@/lib/movies/movie-library-migration";

const registry = createMovieAliasRegistry(syntheticAliases);

function snapshot(
  canonicalId: string,
  identityId: string = canonicalId,
): SavedMovieSnapshot {
  const isTmdb = identityId.startsWith("tmdb:");
  return {
    canonicalId,
    identity: {
      id: identityId,
      source: isTmdb ? "tmdb" : "local",
      sourceId: isTmdb ? identityId.slice(5) : identityId,
    },
    title: "Synthetic movie",
    year: null,
    artwork: null,
    language: {
      requestedLocale: "fr",
      requestedTmdbLocale: "fr-FR",
      originalLanguage: "en",
      titleSource: "localized",
    },
    refreshedAt: "2026-12-16T12:00:00.000Z",
  };
}

describe("future movie library contracts and migration", () => {
  it("validates minimal localized snapshots without fabricating missing metadata", () => {
    expect(savedMovieSnapshotSchema.parse(snapshot("tmdb:303"))).toMatchObject({
      title: "Synthetic movie",
      year: null,
      artwork: null,
    });
  });

  it("rejects inconsistent identity and locale provenance", () => {
    const invalid = snapshot("tmdb:303");
    invalid.identity.sourceId = "999";
    invalid.language.requestedTmdbLocale = "en-US";
    expect(savedMovieSnapshotSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects arbitrary artwork origins in saved snapshots", () => {
    const invalid = snapshot("tmdb:303");
    invalid.artwork = { source: "tmdb", path: "https://example.com/poster.jpg" };
    expect(savedMovieSnapshotSchema.safeParse(invalid).success).toBe(false);
  });

  it("migrates V1 memberships using aliases and existing invariants", () => {
    const input = {
      watchedIds: ["tmdb:101", "unknown-watched", "tmdb:malformed"],
      watchlistIds: [
        "fixture-local-alpha",
        "fixture-local-beta",
        "unknown-watchlist",
      ],
      favoriteIds: ["fixture-local-alpha", "fixture-local-beta", "unknown-favorite"],
    };
    const original = structuredClone(input);
    const result = migrateMovieLibraryToV2(input, registry);

    expect(result).toEqual({
      success: true,
      data: {
        version: 2,
        memberships: {
          watchedIds: [
            "fixture-local-alpha",
            "unknown-watched",
            "tmdb:malformed",
          ],
          watchlistIds: ["tmdb:202", "unknown-watchlist"],
          favoriteIds: ["fixture-local-alpha"],
        },
        snapshots: {},
      },
    });
    expect(input).toEqual(original);
  });

  it("is idempotent and preserves snapshots and unknown IDs", () => {
    const first = migrateMovieLibraryToV2(
      {
        version: 2,
        memberships: {
          watchedIds: ["unknown-id"],
          watchlistIds: [],
          favoriteIds: [],
        },
        snapshots: { "unknown-id": snapshot("unknown-id") },
      },
      registry,
    );
    expect(first.success).toBe(true);
    if (!first.success) return;
    const second = migrateMovieLibraryToV2(first.data, registry);
    expect(second).toEqual(first);
    expect(storedMovieLibraryV2Schema.safeParse(first.data).success).toBe(true);
  });

  it("reports malformed input instead of restoring defaults", () => {
    const result = migrateMovieLibraryToV2(
      { watchedIds: "not-an-array", watchlistIds: [], favoriteIds: [] },
      registry,
    );
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.issues.every((issue) => issue.code === "invalid-storage")).toBe(
      true,
    );
  });

  it("stops on conflicting equivalent snapshots without silently choosing one", () => {
    const result = migrateMovieLibraryToV2(
      {
        version: 2,
        memberships: { watchedIds: [], watchlistIds: [], favoriteIds: [] },
        snapshots: {
          "fixture-local-alpha": snapshot("fixture-local-alpha"),
          "tmdb:101": {
            ...snapshot("tmdb:101"),
            title: "Different approved representation",
          },
        },
      },
      registry,
    );
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "snapshot-conflict",
        canonicalId: "fixture-local-alpha",
        snapshots: expect.arrayContaining([
          expect.objectContaining({ title: "Synthetic movie" }),
          expect.objectContaining({ title: "Different approved representation" }),
        ]),
      }),
    ]);
  });

  it("rejects a snapshot whose metadata identity is unrelated to its key", () => {
    const result = migrateMovieLibraryToV2(
      {
        version: 2,
        memberships: { watchedIds: [], watchlistIds: [], favoriteIds: [] },
        snapshots: {
          "fixture-local-alpha": snapshot("fixture-local-alpha", "tmdb:202"),
        },
      },
      registry,
    );
    expect(result).toEqual({
      success: false,
      issues: [
        expect.objectContaining({
          code: "invalid-storage",
          paths: ["snapshots.fixture-local-alpha"],
        }),
      ],
    });
  });

  it("canonicalizes taste signals independently from library favorites", () => {
    expect(
      canonicalizeTasteProfileMovieIds(
        ["tmdb:101", "fixture-local-alpha", "unknown-taste-id"],
        registry,
      ),
    ).toEqual(["fixture-local-alpha", "unknown-taste-id"]);
  });
});
