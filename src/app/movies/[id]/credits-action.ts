"use server";

import type { CreditsOutcome } from "@/lib/movies/movie-page-data";
import { retryMovieCreditsAtBoundary } from "@/lib/movies/server-credits-action-boundary";

export async function retryMovieCredits(
  movieId: unknown,
  locale: unknown,
): Promise<CreditsOutcome> {
  return retryMovieCreditsAtBoundary(movieId, locale);
}
