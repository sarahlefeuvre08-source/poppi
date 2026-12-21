import type { Locale } from "@/i18n/types";
import type { MoviePageData } from "@/lib/movies/movie-page-data";

type MoviePageLoader = (input: {
  movieId: string;
  locale: Locale;
}) => Promise<MoviePageData>;

export function decodeMovieRouteId(routeId: string) {
  try {
    return { valid: true as const, movieId: decodeURIComponent(routeId) };
  } catch {
    return { valid: false as const };
  }
}

export async function loadMovieRoutePageData(
  routeId: string,
  locale: Locale,
  loadPageData: MoviePageLoader,
): Promise<MoviePageData> {
  const decoded = decodeMovieRouteId(routeId);
  if (!decoded.valid) {
    return {
      status: "failure",
      requestedId: routeId,
      reason: "invalid-identity",
    };
  }
  return loadPageData({ movieId: decoded.movieId, locale });
}
