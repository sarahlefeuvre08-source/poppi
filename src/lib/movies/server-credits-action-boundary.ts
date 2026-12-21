import "server-only";

import { getTmdbId } from "@/lib/movies/movie-identity";
import {
  classifyCreditsOutcome,
  type CreditsOutcome,
  type RemoteMovieCreditsSource,
} from "@/lib/movies/movie-page-data";
import { createServerMovieCreditsSource } from "@/lib/movies/server-movie-page-data";

type CreditsSourceFactory = () => RemoteMovieCreditsSource;

export async function retryMovieCreditsAtBoundary(
  movieId: unknown,
  locale: unknown,
  createSource: CreditsSourceFactory = createServerMovieCreditsSource,
): Promise<CreditsOutcome> {
  if (typeof movieId !== "string") {
    return { status: "failure", reason: "temporarily-unavailable" };
  }
  const tmdbId = getTmdbId(movieId);
  if (tmdbId === undefined || (locale !== "en" && locale !== "fr")) {
    return { status: "failure", reason: "temporarily-unavailable" };
  }

  const result = await createSource().getMovieCredits({ tmdbId, locale });
  if (!result.ok) return { status: "failure", reason: result.reason };
  return classifyCreditsOutcome(result.data);
}
