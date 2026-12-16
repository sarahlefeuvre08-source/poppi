import type { MovieDataSourceId } from "@/types/movie";

const tmdbPrefix = "tmdb:";
const canonicalTmdbId = /^tmdb:([1-9]\d*)$/;

export type MovieIdentity = {
  id: string;
  source: MovieDataSourceId;
  sourceId: string;
};

export type ParsedMovieIdentity =
  | { valid: true; identity: MovieIdentity }
  | { valid: false; id: string; reason: "empty" | "malformed-tmdb-id" };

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

/** Classifies the namespace only. It does not imply that the full ID is valid. */
export function hasTmdbMovieIdPrefix(movieId: string) {
  return movieId.startsWith(tmdbPrefix);
}

export function getTmdbId(movieId: string) {
  if (!hasTmdbMovieIdPrefix(movieId)) return undefined;

  const match = canonicalTmdbId.exec(movieId);
  // JavaScript's `$` can match before a final line terminator. Requiring the
  // complete match to equal the input closes that otherwise-surprising gap.
  if (!match || match[0] !== movieId) return undefined;

  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function isTmdbMovieId(movieId: string) {
  return getTmdbId(movieId) !== undefined;
}

/**
 * Parses identity syntax only. A syntactically valid local identity may still
 * be absent from the local catalogue; catalogue existence is a resolver concern.
 */
export function parseMovieIdentity(movieId: string): ParsedMovieIdentity {
  if (!movieId) return { valid: false, id: movieId, reason: "empty" };
  if (hasTmdbMovieIdPrefix(movieId)) {
    const tmdbId = getTmdbId(movieId);
    return tmdbId === undefined
      ? { valid: false, id: movieId, reason: "malformed-tmdb-id" }
      : { valid: true, identity: createTmdbMovieIdentity(tmdbId) };
  }

  return { valid: true, identity: createLocalMovieIdentity(movieId) };
}
