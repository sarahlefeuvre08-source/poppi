import type { Movie } from "@/types/movie";

/**
 * The UI can depend on this small contract instead of knowing whether movie
 * data came from the local fixture or a future remote service.
 */
export interface MovieDataSource {
  listMovies(): Promise<readonly Movie[]>;
  getMovieById(id: string): Promise<Movie | undefined>;
  searchMovies(query: string): Promise<readonly Movie[]>;
}
