import "server-only";

import type { Locale } from "@/i18n/types";
import { productionMovieAliases } from "@/lib/movies/movie-aliases";
import { loadMoviePageData, type RemoteMovieCreditsSource } from "@/lib/movies/movie-page-data";
import { createMovieResolver } from "@/lib/movies/movie-resolver";
import { localMovieSource } from "@/lib/movies/local-movie-source";
import { createServerMovieDetailsSource } from "@/lib/movies/server-movie-resolver";
import { toTmdbLocale } from "@/lib/movies/tmdb-mapper";
import { createTmdbServerClient, type TmdbServerClient } from "@/lib/tmdb/server/client";

function mapCreditsFailure(code: string) {
  if (code === "cancelled") return "cancelled" as const;
  if (code === "misconfigured") return "configuration-error" as const;
  return "temporarily-unavailable" as const;
}

export function createServerMovieCreditsSource(
  client: TmdbServerClient = createTmdbServerClient(),
): RemoteMovieCreditsSource {
  return {
    async getMovieCredits(input) {
      const result = await client.getMovieCredits({
        movieId: input.tmdbId,
        locale: toTmdbLocale(input.locale),
        signal: input.signal,
      });
      return result.ok
        ? result
        : { ok: false, reason: mapCreditsFailure(result.error.code) };
    },
  };
}

export function createServerMoviePageLoader(client = createTmdbServerClient()) {
  const remoteDetailsSource = createServerMovieDetailsSource(client);
  return (input: { movieId: string; locale: Locale; signal?: AbortSignal }) =>
    loadMoviePageData(input, {
      resolveMovie: createMovieResolver({
        aliases: productionMovieAliases,
        localSource: localMovieSource,
        remoteSource: remoteDetailsSource,
      }),
      localSource: localMovieSource,
      remoteDetailsSource,
      remoteCreditsSource: createServerMovieCreditsSource(client),
    });
}

export const loadServerMoviePageData = createServerMoviePageLoader();
