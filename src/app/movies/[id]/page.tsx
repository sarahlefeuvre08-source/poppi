import { cookies } from "next/headers";

import { MovieDetailsPageContent } from "@/components/movies/movie-details-page";
import { MoviePageFailure } from "@/components/movies/movie-page-state";
import { RemoteMovieDetailsPage } from "@/components/movies/remote-movie-details-page";
import { localePreferenceCookie, parseLocalePreference } from "@/i18n/locale-preference";
import { getMovieSource } from "@/lib/movie-navigation";
import { localMovieSource } from "@/lib/movies/local-movie-source";
import { loadMovieRoutePageData } from "@/lib/movies/movie-route";
import { loadServerMoviePageData } from "@/lib/movies/server-movie-page-data";

export default async function MovieDetailsPage({ params, searchParams }: PageProps<"/movies/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const source = getMovieSource(query.from);
  const cookieStore = await cookies();
  const locale = parseLocalePreference(cookieStore.get(localePreferenceCookie)?.value);
  const pageData = await loadMovieRoutePageData(id, locale, loadServerMoviePageData);
  if (pageData.status === "failure") {
    return <MoviePageFailure movieId={pageData.requestedId} reason={pageData.reason} source={source} />;
  }
  if (pageData.resolvedBy === "local") {
    const movie = await localMovieSource.getMovieById(pageData.details.id);
    if (movie) return <MovieDetailsPageContent movie={movie} source={source} />;
  }
  return <RemoteMovieDetailsPage details={pageData.details} credits={pageData.credits} source={source} />;
}
