import { getMovieById, movieCatalog } from "@/data/movies";
import type { MovieDataSource } from "@/lib/movies/movie-source";

export const localMovieSource: MovieDataSource = {
  async listMovies() {
    return movieCatalog;
  },
  async getMovieById(id) {
    return getMovieById(id);
  },
  async searchMovies(query) {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return movieCatalog;

    return movieCatalog.filter((movie) =>
      movie.title.toLocaleLowerCase().includes(normalizedQuery),
    );
  },
};
