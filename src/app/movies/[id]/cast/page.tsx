import { notFound } from "next/navigation";

import { CastPage } from "@/components/movies/cast-page";
import { getMovieSource } from "@/lib/movie-navigation";
import { localMovieSource } from "@/lib/movies/local-movie-source";

export default async function FullCastPage({ params, searchParams }: PageProps<"/movies/[id]/cast">) {
  const { id } = await params;
  const query = await searchParams;
  const movie = await localMovieSource.getMovieById(id);
  if (!movie?.actors?.length) notFound();
  return <CastPage movie={{ ...movie, actors: movie.actors }} source={getMovieSource(query.from)} />;
}
