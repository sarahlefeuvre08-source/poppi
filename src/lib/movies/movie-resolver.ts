import type { Locale } from "@/i18n/types";
import {
  canonicalizeMovieId,
  getEquivalentMovieIds,
  type MovieAliasRegistry,
} from "@/lib/movies/movie-aliases";
import { getTmdbId, parseMovieIdentity } from "@/lib/movies/movie-identity";
import {
  validateSavedMovieSnapshotForCanonical,
  type SavedMovieSnapshot,
  type SavedMovieSnapshotDiagnostic,
} from "@/lib/movies/movie-library-contracts";
import { adaptLocalMovieToDetails } from "@/lib/movies/local-movie-adapter";
import type { MovieDataSource } from "@/lib/movies/movie-source";
import type { MovieDetails } from "@/types/movie-contracts";

export type RemoteMovieResolution =
  | { ok: true; data: MovieDetails }
  | {
      ok: false;
      reason:
        | "not-found"
        | "temporarily-unavailable"
        | "configuration-error"
        | "cancelled";
    };

export type RemoteMovieDetailsSource = {
  getMovieDetails(input: {
    tmdbId: number;
    locale: Locale;
    signal?: AbortSignal;
  }): Promise<RemoteMovieResolution>;
};

export type MovieResolution =
  | {
      status: "resolved";
      requestedId: string;
      canonicalId: string;
      movie: MovieDetails;
      resolvedBy: "local" | "tmdb";
      snapshotDiagnostic?: SavedMovieSnapshotDiagnostic;
    }
  | {
      status: "unresolved";
      requestedId: string;
      canonicalId: string;
      reason:
        | "local-not-found"
        | "remote-not-found"
        | "temporarily-unavailable"
        | "configuration-error"
        | "cancelled";
      snapshot: SavedMovieSnapshot | null;
      snapshotDiagnostic?: SavedMovieSnapshotDiagnostic;
    }
  | {
      status: "invalid";
      requestedId: string;
      reason: "empty" | "malformed-tmdb-id";
    };

export type MovieResolutionPreference =
  | "local-first"
  | "remote-first"
  | "requested-source-first";

type ResolverOptions = {
  aliases: MovieAliasRegistry;
  localSource: MovieDataSource;
  remoteSource?: RemoteMovieDetailsSource;
};

type ResolveInput = {
  movieId: string;
  locale: Locale;
  preference?: MovieResolutionPreference;
  snapshot?: unknown;
  signal?: AbortSignal;
};

type Candidate = { source: "local"; id: string } | { source: "tmdb"; id: string };

function orderedCandidates(
  requestedId: string,
  equivalentIds: readonly string[],
  preference: MovieResolutionPreference,
) {
  const candidates: Candidate[] = equivalentIds.map((id) => ({
    source: getTmdbId(id) === undefined ? "local" : "tmdb",
    id,
  }));
  const sourceOrder =
    preference === "requested-source-first"
      ? getTmdbId(requestedId) === undefined
        ? ["local", "tmdb"]
        : ["tmdb", "local"]
      : preference === "remote-first"
        ? ["tmdb", "local"]
        : ["local", "tmdb"];

  return sourceOrder.flatMap((source) =>
    candidates.filter((candidate) => candidate.source === source),
  );
}

export function createMovieResolver(options: ResolverOptions) {
  return async function resolveMovie(input: ResolveInput): Promise<MovieResolution> {
    const parsed = parseMovieIdentity(input.movieId);
    if (!parsed.valid) {
      return {
        status: "invalid",
        requestedId: input.movieId,
        reason: parsed.reason,
      };
    }

    const canonicalId = canonicalizeMovieId(input.movieId, options.aliases)!;
    const snapshotValidation =
      input.snapshot === undefined || input.snapshot === null
        ? null
        : validateSavedMovieSnapshotForCanonical(
            input.snapshot,
            canonicalId,
            options.aliases,
          );
    const snapshot = snapshotValidation?.valid
      ? snapshotValidation.snapshot
      : null;
    const snapshotDiagnostic =
      snapshotValidation && !snapshotValidation.valid
        ? snapshotValidation.diagnostic
        : undefined;
    const diagnostic = snapshotDiagnostic ? { snapshotDiagnostic } : {};
    const unresolved = (
      reason: Extract<MovieResolution, { status: "unresolved" }>["reason"],
    ): MovieResolution => ({
      status: "unresolved",
      requestedId: input.movieId,
      canonicalId,
      reason,
      snapshot,
      ...diagnostic,
    });

    // Invalid request syntax takes precedence above. Once identity is valid,
    // intentional cancellation wins over every source and fallback outcome.
    if (input.signal?.aborted) return unresolved("cancelled");

    const candidates = orderedCandidates(
      input.movieId,
      getEquivalentMovieIds(input.movieId, options.aliases),
      input.preference ?? "local-first",
    );
    let remoteFailure: RemoteMovieResolution | null = null;
    let attemptedLocal = false;

    for (const candidate of candidates) {
      if (input.signal?.aborted) return unresolved("cancelled");

      if (candidate.source === "local") {
        attemptedLocal = true;
        const movie = await options.localSource.getMovieById(candidate.id);
        if (input.signal?.aborted) return unresolved("cancelled");
        if (movie) {
          return {
            status: "resolved",
            requestedId: input.movieId,
            canonicalId,
            movie: adaptLocalMovieToDetails(movie, input.locale),
            resolvedBy: "local",
            ...diagnostic,
          };
        }
        continue;
      }

      const tmdbId = getTmdbId(candidate.id)!;
      if (!options.remoteSource) {
        remoteFailure = { ok: false, reason: "temporarily-unavailable" };
        continue;
      }
      const remote = await options.remoteSource.getMovieDetails({
        tmdbId,
        locale: input.locale,
        signal: input.signal,
      });
      if (input.signal?.aborted) return unresolved("cancelled");
      if (remote.ok) {
        if (
          remote.data.id !== candidate.id ||
          remote.data.source !== "tmdb" ||
          remote.data.sourceId !== String(tmdbId)
        ) {
          remoteFailure = { ok: false, reason: "temporarily-unavailable" };
          continue;
        }
        return {
          status: "resolved",
          requestedId: input.movieId,
          canonicalId,
          movie: remote.data,
          resolvedBy: "tmdb",
          ...diagnostic,
        };
      }
      remoteFailure = remote;
      if (remote.reason === "cancelled") return unresolved("cancelled");
    }

    const reason =
      remoteFailure && !remoteFailure.ok
        ? remoteFailure.reason === "not-found"
          ? "remote-not-found"
          : remoteFailure.reason
        : attemptedLocal
          ? "local-not-found"
          : "temporarily-unavailable";
    return unresolved(reason);
  };
}
