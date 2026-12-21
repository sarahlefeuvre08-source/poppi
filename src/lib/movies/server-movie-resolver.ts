import "server-only";

import type { Locale } from "@/i18n/types";
import { toTmdbLocale } from "@/lib/movies/tmdb-mapper";
import type {
  RemoteMovieDetailsSource,
  RemoteMovieResolution,
} from "@/lib/movies/movie-resolver";
import {
  createTmdbServerClient,
  type TmdbServerClient,
} from "@/lib/tmdb/server/client";

function mapFailure(code: string): RemoteMovieResolution {
  if (code === "not_found") return { ok: false, reason: "not-found" };
  if (code === "cancelled") return { ok: false, reason: "cancelled" };
  if (code === "misconfigured") {
    return { ok: false, reason: "configuration-error" };
  }
  return { ok: false, reason: "temporarily-unavailable" };
}

export function createServerMovieDetailsSource(
  client: TmdbServerClient = createTmdbServerClient(),
): RemoteMovieDetailsSource {
  return {
    async getMovieDetails(input: {
      tmdbId: number;
      locale: Locale;
      signal?: AbortSignal;
    }) {
      const result = await client.getMovieDetails({
        movieId: input.tmdbId,
        locale: toTmdbLocale(input.locale),
        signal: input.signal,
      });
      return result.ok ? result : mapFailure(result.error.code);
    },
  };
}
