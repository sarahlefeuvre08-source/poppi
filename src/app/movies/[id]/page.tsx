import { notFound } from "next/navigation";

import { MovieDetailsPageContent } from "@/components/movies/movie-details-page";
import { getMovieSource } from "@/lib/movie-navigation";
import { localMovieSource } from "@/lib/movies/local-movie-source";

export default async function MovieDetailsPage({ params, searchParams }: PageProps<"/movies/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const movie = await localMovieSource.getMovieById(id);
  if (!movie) notFound();
  return <MovieDetailsPageContent movie={movie} source={getMovieSource(query.from)} />;
}
