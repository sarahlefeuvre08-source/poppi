import { parseMovieIdentity } from "@/lib/movies/movie-identity";

export type MovieAliasGroup = {
  canonicalId: string;
  aliases: readonly string[];
};

export type MovieAliasRegistry = {
  readonly groups: readonly MovieAliasGroup[];
  canonicalIdFor(movieId: string): string | undefined;
  equivalentIdsFor(movieId: string): readonly string[];
};

export class MovieAliasConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MovieAliasConfigurationError";
  }
}

function requireValidId(movieId: string, context: string) {
  const parsed = parseMovieIdentity(movieId);
  if (!parsed.valid) {
    throw new MovieAliasConfigurationError(`${context} contains invalid ID ${JSON.stringify(movieId)}.`);
  }
}

/**
 * Structural validation cannot prove that two IDs represent the same work.
 * Production mappings require separate evidence and owner approval.
 */
export function createMovieAliasRegistry(
  input: readonly MovieAliasGroup[],
): MovieAliasRegistry {
  const canonicalIds = new Set<string>();
  const ownerByAlias = new Map<string, string>();
  const canonicalById = new Map<string, string>();
  const equivalentsById = new Map<string, readonly string[]>();
  const groups = input.map((candidate, groupIndex) => {
    requireValidId(candidate.canonicalId, `Alias group ${groupIndex}`);
    if (canonicalIds.has(candidate.canonicalId)) {
      throw new MovieAliasConfigurationError(
        `Duplicate canonical identity ${JSON.stringify(candidate.canonicalId)}.`,
      );
    }
    canonicalIds.add(candidate.canonicalId);

    if (candidate.aliases.length === 0) {
      throw new MovieAliasConfigurationError(`Alias group ${groupIndex} is empty.`);
    }

    const aliases = candidate.aliases.map((alias) => {
      requireValidId(alias, `Alias group ${groupIndex}`);
      const owner = ownerByAlias.get(alias);
      if (owner) {
        throw new MovieAliasConfigurationError(
          `Identity ${JSON.stringify(alias)} overlaps alias groups ${JSON.stringify(owner)} and ${JSON.stringify(candidate.canonicalId)}.`,
        );
      }
      ownerByAlias.set(alias, candidate.canonicalId);
      return alias;
    });

    if (new Set(aliases).size !== aliases.length) {
      throw new MovieAliasConfigurationError(
        `Alias group ${JSON.stringify(candidate.canonicalId)} contains duplicate identities.`,
      );
    }
    if (!aliases.includes(candidate.canonicalId)) {
      throw new MovieAliasConfigurationError(
        `Canonical identity ${JSON.stringify(candidate.canonicalId)} must belong to its own group.`,
      );
    }

    return Object.freeze({
      canonicalId: candidate.canonicalId,
      aliases: Object.freeze([...aliases]),
    });
  });

  for (const group of groups) {
    for (const alias of group.aliases) {
      canonicalById.set(alias, group.canonicalId);
      equivalentsById.set(alias, group.aliases);
    }
  }

  return Object.freeze({
    groups: Object.freeze([...groups]),
    canonicalIdFor(movieId) {
      if (!parseMovieIdentity(movieId).valid) return undefined;
      return canonicalById.get(movieId) ?? movieId;
    },
    equivalentIdsFor(movieId) {
      if (!parseMovieIdentity(movieId).valid) return Object.freeze([]);
      return equivalentsById.get(movieId) ?? Object.freeze([movieId]);
    },
  });
}

/** Production aliases intentionally remain empty until individually approved. */
export const productionMovieAliases = createMovieAliasRegistry([]);

export function canonicalizeMovieId(
  movieId: string,
  registry: MovieAliasRegistry,
) {
  return registry.canonicalIdFor(movieId);
}

export function getEquivalentMovieIds(
  movieId: string,
  registry: MovieAliasRegistry,
) {
  return registry.equivalentIdsFor(movieId);
}

export function areMovieIdsEquivalent(
  left: string,
  right: string,
  registry: MovieAliasRegistry,
) {
  const leftCanonical = canonicalizeMovieId(left, registry);
  const rightCanonical = canonicalizeMovieId(right, registry);
  return leftCanonical !== undefined && leftCanonical === rightCanonical;
}

export function hasEquivalentMovieId(
  membership: ReadonlySet<string>,
  movieId: string,
  registry: MovieAliasRegistry,
) {
  return getEquivalentMovieIds(movieId, registry).some((id) => membership.has(id));
}

export type DeduplicatedMovieRecord<T> = {
  canonicalId: string;
  record: T;
};

/** Retains the first metadata record for each canonical identity. */
export function deduplicateMoviesByIdentity<T extends { id: string }>(
  records: readonly T[],
  registry: MovieAliasRegistry,
): DeduplicatedMovieRecord<T>[] {
  const selected = new Map<string, T>();
  for (const record of records) {
    const canonicalId = canonicalizeMovieId(record.id, registry);
    if (canonicalId !== undefined && !selected.has(canonicalId)) {
      selected.set(canonicalId, record);
    }
  }
  return [...selected].map(([canonicalId, record]) => ({ canonicalId, record }));
}
