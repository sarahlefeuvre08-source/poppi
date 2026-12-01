import type { MovieDataSourceId } from "@/types/movie";

const tmdbPrefix = "tmdb:";

export type MovieIdentity = {
  id: string;
  source: MovieDataSourceId;
  sourceId: string;
};

/**
 * Local IDs intentionally remain unchanged because existing localStorage state
 * already references them. Future remote IDs are namespaced to avoid collisions.
 */
export function createLocalMovieIdentity(legacyId: string): MovieIdentity {
  return {
    id: legacyId,
    source: "local",
    sourceId: legacyId,
  };
}

export function createTmdbMovieIdentity(tmdbId: number): MovieIdentity {
  if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) {
    throw new TypeError("A TMDB movie ID must be a positive safe integer.");
  }

  const sourceId = String(tmdbId);
  return {
    id: `${tmdbPrefix}${sourceId}`,
    source: "tmdb",
    sourceId,
  };
}

export function isTmdbMovieId(movieId: string) {
  return movieId.startsWith(tmdbPrefix);
}

export function getTmdbId(movieId: string) {
  if (!isTmdbMovieId(movieId)) return undefined;

  const parsed = Number(movieId.slice(tmdbPrefix.length));
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}
