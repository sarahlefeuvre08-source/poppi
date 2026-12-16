import { describe, expect, it } from "vitest";

import syntheticAliases from "@/../tests/fixtures/identity/movie-aliases.synthetic.json";
import {
  areMovieIdsEquivalent,
  canonicalizeMovieId,
  createMovieAliasRegistry,
  deduplicateMoviesByIdentity,
  getEquivalentMovieIds,
  hasEquivalentMovieId,
  MovieAliasConfigurationError,
  productionMovieAliases,
} from "@/lib/movies/movie-aliases";

describe("movie aliases", () => {
  const registry = createMovieAliasRegistry(syntheticAliases);

  it("keeps the production registry empty", () => {
    expect(productionMovieAliases.groups).toEqual([]);
  });

  it("canonicalizes and compares aliases in either direction", () => {
    expect(canonicalizeMovieId("tmdb:101", registry)).toBe("fixture-local-alpha");
    expect(canonicalizeMovieId("fixture-local-alpha", registry)).toBe(
      "fixture-local-alpha",
    );
    expect(areMovieIdsEquivalent("tmdb:101", "fixture-local-alpha", registry)).toBe(
      true,
    );
    expect(getEquivalentMovieIds("tmdb:101", registry)).toEqual([
      "fixture-local-alpha",
      "tmdb:101",
    ]);
  });

  it("keeps unknown valid IDs represented as their own equivalence class", () => {
    expect(canonicalizeMovieId("unknown-recovery-id", registry)).toBe(
      "unknown-recovery-id",
    );
    expect(getEquivalentMovieIds("unknown-recovery-id", registry)).toEqual([
      "unknown-recovery-id",
    ]);
  });

  it("does not coerce invalid IDs into equivalence", () => {
    expect(canonicalizeMovieId("tmdb:01", registry)).toBeUndefined();
    expect(areMovieIdsEquivalent("tmdb:01", "tmdb:1", registry)).toBe(false);
  });

  it("supports alias-aware membership", () => {
    expect(
      hasEquivalentMovieId(new Set(["fixture-local-alpha"]), "tmdb:101", registry),
    ).toBe(true);
  });

  it("deduplicates deterministically and retains the first metadata record", () => {
    const first = { id: "tmdb:101", title: "Remote metadata" };
    const result = deduplicateMoviesByIdentity(
      [first, { id: "fixture-local-alpha", title: "Local metadata" }],
      registry,
    );
    expect(result).toEqual([{ canonicalId: "fixture-local-alpha", record: first }]);
  });

  it("does not merge unverified records merely because their titles match", () => {
    expect(
      deduplicateMoviesByIdentity(
        [
          { id: "unverified-a", title: "Shared title" },
          { id: "unverified-b", title: "Shared title" },
        ],
        registry,
      ),
    ).toHaveLength(2);
  });

  it.each([
    [
      "missing canonical member",
      [{ canonicalId: "fixture-a", aliases: ["tmdb:1"] }],
    ],
    [
      "duplicate canonical group",
      [
        { canonicalId: "fixture-a", aliases: ["fixture-a"] },
        { canonicalId: "fixture-a", aliases: ["fixture-a"] },
      ],
    ],
    [
      "overlapping groups",
      [
        { canonicalId: "fixture-a", aliases: ["fixture-a", "tmdb:1"] },
        { canonicalId: "fixture-b", aliases: ["fixture-b", "tmdb:1"] },
      ],
    ],
    [
      "invalid identity",
      [{ canonicalId: "fixture-a", aliases: ["fixture-a", "tmdb:01"] }],
    ],
  ])("rejects %s", (_label, groups) => {
    expect(() => createMovieAliasRegistry(groups)).toThrow(
      MovieAliasConfigurationError,
    );
  });

  it("freezes validated alias configuration", () => {
    expect(Object.isFrozen(registry)).toBe(true);
    expect(Object.isFrozen(registry.groups)).toBe(true);
    expect(Object.isFrozen(registry.groups[0].aliases)).toBe(true);
  });
});
