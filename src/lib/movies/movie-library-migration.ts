import type { z } from "zod";

import {
  canonicalizeMovieId,
  type MovieAliasRegistry,
} from "@/lib/movies/movie-aliases";
import {
  storedMovieLibraryV1Schema,
  storedMovieLibraryV2Schema,
  validateSavedMovieSnapshotForCanonical,
  type SavedMovieSnapshot,
  type StoredMovieLibraryV2,
  type StoredMovieMemberships,
} from "@/lib/movies/movie-library-contracts";

export type MovieLibraryMigrationIssue = {
  code: "invalid-storage" | "snapshot-conflict";
  message: string;
  paths?: string[];
  canonicalId?: string;
  snapshots?: SavedMovieSnapshot[];
};

export type MovieLibraryMigrationResult =
  | { success: true; data: StoredMovieLibraryV2 }
  | { success: false; issues: MovieLibraryMigrationIssue[] };

function validationIssues(error: z.ZodError): MovieLibraryMigrationIssue[] {
  return error.issues.map((issue) => ({
    code: "invalid-storage",
    message: issue.message,
    paths: [issue.path.join(".")],
  }));
}

function canonicalOrOriginal(movieId: string, registry: MovieAliasRegistry) {
  return canonicalizeMovieId(movieId, registry) ?? movieId;
}

function uniqueCanonicalIds(ids: readonly string[], registry: MovieAliasRegistry) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of ids) {
    const canonicalId = canonicalOrOriginal(id, registry);
    if (!seen.has(canonicalId)) {
      seen.add(canonicalId);
      result.push(canonicalId);
    }
  }
  return result;
}

export function normalizeMovieMemberships(
  memberships: StoredMovieMemberships,
  registry: MovieAliasRegistry,
): StoredMovieMemberships {
  const watchedIds = uniqueCanonicalIds(memberships.watchedIds, registry);
  const watched = new Set(watchedIds);
  const watchlistIds = uniqueCanonicalIds(memberships.watchlistIds, registry).filter(
    (id) => !watched.has(id),
  );
  const favoriteIds = uniqueCanonicalIds(memberships.favoriteIds, registry).filter(
    (id) => watched.has(id),
  );
  return { watchedIds, watchlistIds, favoriteIds };
}

function snapshotsEqual(
  left: SavedMovieSnapshot,
  right: SavedMovieSnapshot,
) {
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Pure future-storage migration. It neither reads nor writes browser storage.
 * Conflicting equivalent snapshots stop migration so no metadata is silently lost.
 */
export function migrateMovieLibraryToV2(
  input: unknown,
  registry: MovieAliasRegistry,
): MovieLibraryMigrationResult {
  const v2 = storedMovieLibraryV2Schema.safeParse(input);
  const v1 = v2.success ? null : storedMovieLibraryV1Schema.safeParse(input);
  if (!v2.success && !v1?.success) {
    return {
      success: false,
      issues: validationIssues(v1?.error ?? v2.error),
    };
  }

  let memberships: StoredMovieMemberships;
  let sourceSnapshots: SavedMovieSnapshot[];
  if (v2.success) {
    memberships = v2.data.memberships;
    sourceSnapshots = Object.values(v2.data.snapshots);
  } else if (v1?.success) {
    memberships = v1.data;
    sourceSnapshots = [];
  } else {
    // The validation failure returned above makes this branch unreachable, but
    // keeping it explicit also protects the narrowing if schemas change later.
    return { success: false, issues: validationIssues(v2.error) };
  }
  const snapshots = new Map<string, SavedMovieSnapshot>();
  const conflicts = new Map<string, SavedMovieSnapshot[]>();

  for (const snapshot of sourceSnapshots) {
    const canonicalId = canonicalOrOriginal(snapshot.canonicalId, registry);
    const validation = validateSavedMovieSnapshotForCanonical(
      snapshot,
      canonicalId,
      registry,
    );
    if (!validation.valid) {
      return {
        success: false,
        issues: [{
          code: "invalid-storage",
          message: validation.diagnostic.message,
          paths: [`snapshots.${snapshot.canonicalId}`],
        }],
      };
    }
    const normalized = { ...validation.snapshot, canonicalId };
    const existing = snapshots.get(canonicalId);
    if (!existing) {
      snapshots.set(canonicalId, normalized);
      continue;
    }
    if (!snapshotsEqual(existing, normalized)) {
      conflicts.set(canonicalId, [
        ...(conflicts.get(canonicalId) ?? [existing]),
        normalized,
      ]);
    }
  }

  if (conflicts.size > 0) {
    return {
      success: false,
      issues: [...conflicts].map(([canonicalId, conflictingSnapshots]) => ({
        code: "snapshot-conflict",
        message: `Equivalent identity snapshots conflict for ${JSON.stringify(canonicalId)}.`,
        canonicalId,
        snapshots: conflictingSnapshots,
      })),
    };
  }

  return {
    success: true,
    data: {
      version: 2,
      memberships: normalizeMovieMemberships(memberships, registry),
      snapshots: Object.fromEntries(snapshots),
    },
  };
}

export function canonicalizeTasteProfileMovieIds(
  favoriteMovieIds: readonly string[],
  registry: MovieAliasRegistry,
) {
  return uniqueCanonicalIds(favoriteMovieIds, registry);
}
